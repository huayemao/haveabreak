'use client';

import { QuoteWithBook } from '@haveabreak/card/types';
import {
  VibrantPalette,
  loadCoverImageForCanvas,
  resolveVibrantPaletteAsync,
} from './coverPalette';
import { processBookCover } from './cleanCover';
import { getFinePaperTextureUrl } from './wallTexture';
import { getQuoteWindowMetrics } from './quoteTypography';
import { writeFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { save } from '@tauri-apps/plugin-dialog';
import { isTauriBuild } from '@/lib/utils';

export type ExportFormat = 'png' | 'svg';
export type ExportGapPreset = 'none' | 'sm' | 'md' | 'lg';
export type ExportBackgroundMode = 'transparent' | 'color';

export interface ExportCardLabels {
  authorSuffix: string;
  translatorSuffix: string;
  pagePrefix: string;
  pageSuffix: string;
}

export interface ExportCardsOptions {
  cards: QuoteWithBook[];
  format: ExportFormat;
  rounded: boolean;
  columns: number;
  gapPreset: ExportGapPreset;
  backgroundMode: ExportBackgroundMode;
  backgroundColor: string;
  labels: ExportCardLabels;
}

export interface ExportedFileResult {
  format: ExportFormat;
  blob: Blob;
  svgText?: string;
  width: number;
  height: number;
}

const QUOTE_PATH_1 =
  'M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z';
const QUOTE_PATH_2 =
  'M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z';

const BODY_FONT_STACK = "'LXGWWenKai', 'Noto Serif SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const TITLE_FONT_STACK = "'Noto Serif SC', 'Songti SC', 'SimSun', Georgia, serif";
const MONO_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

const CLOSING_PUNCT = new Set(
  Array.from('，。！？；：、）》」』】”’…—,.!?;:)]}%'),
);

export const GAP_RATIO_MAP: Record<ExportGapPreset, number> = {
  none: 0,
  sm: 0.055,
  md: 0.095,
  lg: 0.145,
};

interface PreparedCardAssets {
  card: QuoteWithBook;
  palette: VibrantPalette;
  coverImg: HTMLImageElement | null;
  coverDataUrl: string | null;
  isSilhouette: boolean;
}

interface TextLineItem {
  text: string;
  indent: number;
  width: number;
}

interface ComputedCardLayout {
  u: number;
  cardW: number;
  cardH: number;
  pad: number;
  outerR: number;
  winX: number;
  winY: number;
  winW: number;
  winH: number;
  winR: number;
  stageX: number;
  stageY: number;
  stageW: number;
  stageH: number;
  fontPx: number;
  lineHeight: number;
  iconPx: number;
  indentPx: number;
  blockX: number;
  textStartY: number;
  lines: TextLineItem[];
  locationText: string | null;
  locFontPx: number;
  locY: number;
  locRightX: number;
  coverBox: { x: number; y: number; w: number; h: number; r: number };
  metaCenterX: number;
  titleFontPx: number;
  titleLines: string[];
  titleStartY: number;
  titleLineH: number;
  authorFontPx: number;
  authorLines: string[];
  authorStartY: number;
  authorLineH: number;
  pubFontPx: number;
  publisherLine: string | null;
  pubY: number;
  isbnFontPx: number;
  isbnLine: string | null;
  isbnY: number;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (radius <= 0.1) {
    ctx.rect(x, y, w, h);
  } else {
    ctx.roundRect(x, y, w, h, radius);
  }
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function imageToDataUrl(img: HTMLImageElement, maxDim = 640): string | null {
  try {
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return null;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

async function prepareSingleCardAssets(card: QuoteWithBook): Promise<PreparedCardAssets> {
  const seed = `${card.book.id}-${card.book.title}`;
  const palettePromise = resolveVibrantPaletteAsync(card.book.cover, seed);

  let coverImg: HTMLImageElement | null = null;
  let coverDataUrl: string | null = null;
  let isSilhouette = false;

  if (card.book.cover) {
    try {
      const cleaned = await processBookCover(card.book.cover);
      isSilhouette = cleaned.isSilhouette;
      if (cleaned.src.startsWith('data:') || cleaned.src.startsWith('blob:')) {
        coverImg = await loadImageElement(cleaned.src);
      } else {
        coverImg = await loadCoverImageForCanvas(cleaned.src);
      }
      coverDataUrl = cleaned.src.startsWith('data:')
        ? cleaned.src
        : imageToDataUrl(coverImg);
    } catch {
      coverImg = null;
      coverDataUrl = null;
    }
  }

  const palette = await palettePromise;
  return {
    card,
    palette,
    coverImg,
    coverDataUrl,
    isSilhouette,
  };
}

/**
 * Tokenizes mixed CJK and Latin text so English words don't split mid-word
 * while CJK characters wrap smoothly and closing punctuation stays attached.
 */
function tokenizeParagraph(paragraph: string): string[] {
  const rawTokens: string[] = [];
  const regex = /[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*|\s+|./gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(paragraph)) !== null) {
    rawTokens.push(match[0]);
  }

  const merged: string[] = [];
  for (const tok of rawTokens) {
    if (merged.length > 0 && tok.length === 1 && CLOSING_PUNCT.has(tok)) {
      const prev = merged[merged.length - 1];
      if (!/^\s+$/.test(prev)) {
        merged[merged.length - 1] = prev + tok;
        continue;
      }
    }
    merged.push(tok);
  }
  return merged;
}

function wrapQuoteLines(
  ctx: CanvasRenderingContext2D,
  content: string,
  maxWidth: number,
  firstLineIndent: number,
): TextLineItem[] {
  const paragraphs = content.replace(/\r\n/g, '\n').split('\n');
  const lines: TextLineItem[] = [];
  let isVeryFirstLine = true;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const para = paragraphs[pIdx];
    const currentIndent = isVeryFirstLine ? firstLineIndent : 0;

    if (para.trim().length === 0) {
      lines.push({ text: '', indent: currentIndent, width: currentIndent });
      isVeryFirstLine = false;
      continue;
    }

    const tokens = tokenizeParagraph(para);
    let lineText = '';
    let lineIndent = currentIndent;
    let availW = Math.max(20, maxWidth - lineIndent);

    const flushLine = () => {
      const w = ctx.measureText(lineText).width;
      lines.push({ text: lineText, indent: lineIndent, width: lineIndent + w });
      lineText = '';
      isVeryFirstLine = false;
      lineIndent = 0;
      availW = Math.max(20, maxWidth);
    };

    for (const token of tokens) {
      if (lineText.length === 0 && /^\s+$/.test(token)) {
        continue;
      }
      const candidate = lineText + token;
      if (ctx.measureText(candidate).width <= availW) {
        lineText = candidate;
      } else if (lineText.length > 0) {
        flushLine();
        if (!/^\s+$/.test(token)) {
          if (ctx.measureText(token).width <= availW) {
            lineText = token;
          } else {
            // Break extra-long unspaced token character by character
            for (const ch of Array.from(token)) {
              if (ctx.measureText(lineText + ch).width <= availW) {
                lineText += ch;
              } else {
                if (lineText.length > 0) flushLine();
                lineText = ch;
              }
            }
          }
        }
      } else {
        // Single token wider than first line
        for (const ch of Array.from(token)) {
          if (ctx.measureText(lineText + ch).width <= availW) {
            lineText += ch;
          } else {
            if (lineText.length > 0) flushLine();
            lineText = ch;
          }
        }
      }
    }

    if (lineText.length > 0) {
      flushLine();
    }
  }

  return lines.length > 0 ? lines : [{ text: content, indent: firstLineIndent, width: firstLineIndent }];
}

function truncateSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  let best = ellipsis;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const candidate = chars.slice(0, mid).join('').trimEnd() + ellipsis;
    if (ctx.measureText(candidate).width <= maxWidth) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

function wrapClampedCenteredLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const tokens = tokenizeParagraph(text.trim());
  const rawLines: string[] = [];
  let current = '';

  for (const tok of tokens) {
    if (!current && /^\s+$/.test(tok)) continue;
    const next = current + tok;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else if (current) {
      rawLines.push(current.trim());
      current = /^\s+$/.test(tok) ? '' : tok;
    } else {
      for (const ch of Array.from(tok)) {
        if (ctx.measureText(current + ch).width <= maxWidth) {
          current += ch;
        } else {
          if (current) rawLines.push(current.trim());
          current = ch;
        }
      }
    }
  }
  if (current.trim()) rawLines.push(current.trim());
  if (rawLines.length === 0) return [text];
  if (rawLines.length <= maxLines) return rawLines;

  const kept = rawLines.slice(0, maxLines);
  const overflowCombined = rawLines.slice(maxLines - 1).join('');
  kept[maxLines - 1] = truncateSingleLine(ctx, overflowCombined, maxWidth);
  return kept;
}

function computeCardLayout(
  measureCtx: CanvasRenderingContext2D,
  card: QuoteWithBook,
  cardW: number,
  rounded: boolean,
  labels: ExportCardLabels,
): ComputedCardLayout {
  const u = cardW / 100;
  const cardH = Math.round((cardW * 4) / 3);
  const pad = 3.6 * u;
  const outerR = rounded ? 6.2 * u : 0;

  const bottomH = 35.0 * u;
  const winX = pad;
  const winY = pad;
  const winW = cardW - 2 * pad;
  const winH = cardH - 2 * pad - bottomH;
  const winR = 4.2 * u;

  const winMetrics = getQuoteWindowMetrics(card.content);
  const winPadX = winMetrics.winPadXCqw * u;
  const winPadY = winMetrics.winPadYCqw * u;

  const pageLabel = card.page
    ? `${labels.pagePrefix}${card.page}${labels.pageSuffix}`
    : null;
  const locationParts = [card.chapter, pageLabel].filter(Boolean) as string[];
  const locationText = locationParts.length > 0 ? locationParts.join(' · ') : null;

  const locFontPx = 3.0 * u;
  const locReserveH = locationText ? 5.8 * u : 0;

  const stageX = winX + winPadX;
  const stageY = winY + winPadY;
  const stageW = winW - 2 * winPadX;
  const stageH = winH - 2 * winPadY - locReserveH;

  // Bounded adaptive quote font fitting (identical proportions to QuoteCard.tsx)
  const minFont = cardW * winMetrics.minFontCardRatio;
  const maxFont = cardW * winMetrics.maxFontCardRatio;

  const evaluateCandidate = (fontPx: number) => {
    const ratio = maxFont > minFont ? (fontPx - minFont) / (maxFont - minFont) : 0;
    const lh = 1.82 - ratio * 0.16;
    const indent = fontPx * 1.48;
    measureCtx.font = `400 ${fontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
    const lines = wrapQuoteLines(measureCtx, card.content, stageW, indent);
    const totalH = lines.length * fontPx * lh;
    return { lh, indent, lines, totalH };
  };

  let chosenFont = minFont;
  let chosenEval = evaluateCandidate(maxFont);
  if (chosenEval.totalH <= stageH + 1) {
    chosenFont = maxFont;
  } else {
    let lo = minFont;
    let hi = maxFont;
    let bestFitting: { font: number; evalRes: ReturnType<typeof evaluateCandidate> } | null =
      null;
    for (let i = 0; i < 10; i += 1) {
      const mid = (lo + hi) * 0.5;
      const res = evaluateCandidate(mid);
      if (res.totalH <= stageH + 1) {
        bestFitting = { font: mid, evalRes: res };
        lo = mid;
      } else {
        hi = mid;
      }
    }
    if (bestFitting) {
      chosenFont = bestFitting.font;
      chosenEval = bestFitting.evalRes;
    } else {
      chosenFont = minFont;
      chosenEval = evaluateCandidate(minFont);
    }
  }

  let finalLines = chosenEval.lines;
  const linePx = chosenFont * chosenEval.lh;
  const maxFittingLines = Math.max(2, Math.floor((stageH + 2) / linePx));
  if (finalLines.length > maxFittingLines) {
    measureCtx.font = `400 ${chosenFont.toFixed(2)}px ${BODY_FONT_STACK}`;
    const kept = finalLines.slice(0, maxFittingLines);
    const lastIdx = maxFittingLines - 1;
    const lastItem = kept[lastIdx];
    const maxLineW = stageW - lastItem.indent;
    const truncated = truncateSingleLine(
      measureCtx,
      `${lastItem.text}…`,
      maxLineW,
    );
    kept[lastIdx] = {
      ...lastItem,
      text: truncated,
      width: lastItem.indent + measureCtx.measureText(truncated).width,
    };
    finalLines = kept;
  }

  const totalTextH = finalLines.length * linePx;
  const compactCenter = totalTextH <= stageH * 0.56;
  const maxRenderedLineW = finalLines.reduce((m, l) => Math.max(m, l.width), 0);
  const blockW = compactCenter ? Math.min(stageW, maxRenderedLineW) : stageW;
  const blockX = compactCenter ? stageX + (stageW - blockW) * 0.5 : stageX;
  const textStartY = stageY + Math.max(0, (stageH - totalTextH) * 0.5);

  const locY = winY + winH - winPadY + 0.4 * u;
  const locRightX = winX + winW - winPadX;

  // Bottom Book Cover & Metadata Layout
  const bottomY = winY + winH;
  const bx = pad + 1.2 * u;
  const by = bottomY + 3.2 * u;
  const bw = winW - 2.4 * u;
  const bh = bottomH - 3.6 * u;
  const colGap = 3.2 * u;
  const colW = (bw - colGap) * 0.5;

  const covH = Math.min(bh * 0.94, colW * 0.78 * (10 / 7));
  const covW = covH * 0.7;
  const coverBox = {
    x: bx + (colW - covW) * 0.5,
    y: by + (bh - covH) * 0.5,
    w: covW,
    h: covH,
    r: 1.6 * u,
  };

  const rightX = bx + colW + colGap;
  const metaCenterX = rightX + colW * 0.5;

  const titleFontPx = 4.8 * u;
  const titleLineH = titleFontPx * 1.22;
  measureCtx.font = `700 ${titleFontPx.toFixed(2)}px ${TITLE_FONT_STACK}`;
  const titleLines = wrapClampedCenteredLines(measureCtx, card.book.title, colW, 2);

  const authorFontPx = 3.25 * u;
  const authorLineH = authorFontPx * 1.34;
  measureCtx.font = `500 ${authorFontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
  const authorLines: string[] = [
    truncateSingleLine(measureCtx, `${card.book.author}${labels.authorSuffix}`, colW),
  ];
  if (card.book.translator) {
    authorLines.push(
      truncateSingleLine(
        measureCtx,
        `${card.book.translator}${labels.translatorSuffix}`,
        colW,
      ),
    );
  }

  const pubFontPx = 2.9 * u;
  measureCtx.font = `400 ${pubFontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
  const publisherLine = card.book.publisher
    ? truncateSingleLine(measureCtx, card.book.publisher, colW)
    : null;

  const cleanIsbn =
    card.book.isbn && card.book.isbn !== 'N/A' && card.book.isbn !== 'Unknown'
      ? card.book.isbn.trim()
      : null;
  const isbnFontPx = 2.65 * u;
  measureCtx.font = `400 ${isbnFontPx.toFixed(2)}px ${MONO_FONT_STACK}`;
  const isbnLine = cleanIsbn
    ? truncateSingleLine(measureCtx, `ISBN ${cleanIsbn}`, colW)
    : null;

  // Vertically center the unified right-column metadata block inside [by, by + bh]
  const gapTitleToAuthor = 1.1 * u;
  const gapAuthorToPub = publisherLine || isbnLine ? 1.6 * u : 0;
  const pubBlockH =
    (publisherLine ? pubFontPx * 1.32 : 0) +
    (publisherLine && isbnLine ? 0.35 * u : 0) +
    (isbnLine ? isbnFontPx * 1.28 : 0);

  const totalMetaH =
    titleLines.length * titleLineH +
    gapTitleToAuthor +
    authorLines.length * authorLineH +
    gapAuthorToPub +
    pubBlockH;

  const metaTopY = by + (bh - totalMetaH) * 0.5;
  const titleStartY = metaTopY;
  const authorStartY = titleStartY + titleLines.length * titleLineH + gapTitleToAuthor;
  const pubStartY = authorStartY + authorLines.length * authorLineH + gapAuthorToPub;
  const pubY = pubStartY;
  const isbnY =
    pubStartY + (publisherLine ? pubFontPx * 1.32 + 0.35 * u : 0);

  return {
    u,
    cardW,
    cardH,
    pad,
    outerR,
    winX,
    winY,
    winW,
    winH,
    winR,
    stageX,
    stageY,
    stageW,
    stageH,
    fontPx: chosenFont,
    lineHeight: chosenEval.lh,
    iconPx: chosenFont * 1.06,
    indentPx: chosenEval.indent,
    blockX,
    textStartY,
    lines: finalLines,
    locationText,
    locFontPx,
    locY,
    locRightX,
    coverBox,
    metaCenterX,
    titleFontPx,
    titleLines,
    titleStartY,
    titleLineH,
    authorFontPx,
    authorLines,
    authorStartY,
    authorLineH,
    pubFontPx,
    publisherLine,
    pubY,
    isbnFontPx,
    isbnLine,
    isbnY,
  };
}

function drawCardOnCanvas(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  assets: PreparedCardAssets,
  layout: ComputedCardLayout,
  paperPattern: CanvasPattern | null,
) {
  const { palette, card, coverImg, isSilhouette } = assets;
  const { cardW, cardH, outerR, winX, winY, winW, winH, winR, u } = layout;

  ctx.save();
  ctx.translate(offsetX, offsetY);

  // 1. Outer 3:4 Cardstock Clip & Fill
  drawRoundedRectPath(ctx, 0, 0, cardW, cardH, outerR);
  ctx.clip();

  ctx.fillStyle = palette.cardBg;
  ctx.fillRect(0, 0, cardW, cardH);

  // Fine archival cotton paper tooth on outer cardstock only
  if (paperPattern) {
    ctx.save();
    ctx.globalAlpha = palette.isLightStock ? 0.9 : 0.85;
    const patScale = (cardW / 340) * 0.5;
    if (typeof DOMMatrix !== 'undefined' && paperPattern.setTransform) {
      paperPattern.setTransform(new DOMMatrix().scale(patScale, patScale));
    }
    ctx.fillStyle = paperPattern;
    ctx.fillRect(0, 0, cardW, cardH);
    ctx.restore();
  }

  // Outer subtle 1px hairline border
  ctx.save();
  drawRoundedRectPath(ctx, 0.5, 0.5, cardW - 1, cardH - 1, Math.max(0, outerR - 0.5));
  ctx.strokeStyle = palette.isLightStock
    ? 'rgba(0, 0, 0, 0.05)'
    : 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = Math.max(1, 0.28 * u);
  ctx.stroke();
  ctx.restore();

  // 2. Top Smooth Sunlit Studio Print Window (zero paper texture)
  ctx.save();
  drawRoundedRectPath(ctx, winX, winY, winW, winH, winR);
  ctx.clip();

  const radGrad = ctx.createRadialGradient(
    winX + winW * 0.28,
    winY + winH * 0.18,
    winW * 0.04,
    winX + winW * 0.45,
    winY + winH * 0.45,
    Math.max(winW, winH) * 0.95,
  );
  radGrad.addColorStop(0, palette.studioBg);
  radGrad.addColorStop(1, palette.studioBgDeep);
  ctx.fillStyle = radGrad;
  ctx.fillRect(winX, winY, winW, winH);

  // Angled studio daylight sheen (-26deg)
  ctx.save();
  const cx = winX + winW * 0.5;
  const cy = winY + winH * 0.5;
  ctx.translate(cx, cy);
  ctx.rotate((-26 * Math.PI) / 180);
  const diag = Math.hypot(winW, winH) * 0.72;
  const sheenGrad = ctx.createLinearGradient(0, -diag, 0, diag);
  if (palette.isDarkStudio) {
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0.09)');
    sheenGrad.addColorStop(0.24, 'rgba(255,255,255,0.06)');
    sheenGrad.addColorStop(0.30, 'rgba(0,0,0,0.12)');
    sheenGrad.addColorStop(0.42, 'rgba(0,0,0,0.15)');
    sheenGrad.addColorStop(0.48, 'rgba(255,255,255,0.06)');
    sheenGrad.addColorStop(0.72, 'rgba(255,255,255,0.03)');
    sheenGrad.addColorStop(0.80, 'rgba(0,0,0,0.18)');
    sheenGrad.addColorStop(1, 'rgba(0,0,0,0.22)');
  } else {
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0.48)');
    sheenGrad.addColorStop(0.26, 'rgba(255,255,255,0.30)');
    sheenGrad.addColorStop(0.32, 'rgba(24,20,16,0.032)');
    sheenGrad.addColorStop(0.42, 'rgba(24,20,16,0.042)');
    sheenGrad.addColorStop(0.48, 'rgba(255,255,255,0.34)');
    sheenGrad.addColorStop(0.74, 'rgba(255,255,255,0.16)');
    sheenGrad.addColorStop(0.82, 'rgba(24,20,16,0.038)');
    sheenGrad.addColorStop(1, 'rgba(24,20,16,0.055)');
  }
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(-diag, -diag, diag * 2, diag * 2);
  ctx.restore();

  // Soft edge vignette
  const vigGrad = ctx.createRadialGradient(
    winX + winW * 0.46,
    winY + winH * 0.42,
    winW * 0.28,
    winX + winW * 0.5,
    winY + winH * 0.5,
    Math.max(winW, winH) * 0.78,
  );
  vigGrad.addColorStop(0, 'rgba(12,10,8,0)');
  vigGrad.addColorStop(
    1,
    palette.isDarkStudio ? 'rgba(12,10,8,0.16)' : 'rgba(12,10,8,0.05)',
  );
  ctx.fillStyle = vigGrad;
  ctx.fillRect(winX, winY, winW, winH);

  // Quote Icon (Lucide Quote rotated 180deg)
  if (typeof Path2D !== 'undefined') {
    ctx.save();
    const iconScale = layout.iconPx / 24;
    const iconCenterX = layout.blockX + layout.iconPx * 0.5;
    const iconCenterY =
      layout.textStartY + layout.fontPx * 0.16 + layout.iconPx * 0.5;
    ctx.translate(iconCenterX, iconCenterY);
    ctx.rotate(Math.PI);
    ctx.scale(iconScale, iconScale);
    ctx.translate(-12, -12);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = palette.studioInkMuted;
    ctx.fill(new Path2D(QUOTE_PATH_1));
    ctx.fill(new Path2D(QUOTE_PATH_2));
    ctx.restore();
  }

  // Quote Text Lines
  ctx.save();
  ctx.font = `400 ${layout.fontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
  ctx.fillStyle = palette.studioInk;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const lineStep = layout.fontPx * layout.lineHeight;
  for (let i = 0; i < layout.lines.length; i += 1) {
    const item = layout.lines[i];
    if (!item.text) continue;
    const ly = layout.textStartY + i * lineStep + lineStep * 0.5;
    ctx.fillText(item.text, layout.blockX + item.indent, ly);
  }
  ctx.restore();

  // Optional Chapter · Page Colophon inside window bottom-right
  if (layout.locationText) {
    ctx.save();
    ctx.font = `400 ${layout.locFontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
    ctx.fillStyle = palette.studioInkMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      truncateSingleLine(ctx, layout.locationText, layout.stageW),
      layout.locRightX,
      layout.locY,
    );
    ctx.restore();
  }

  // Debossed inner window rim
  drawRoundedRectPath(ctx, winX + 0.5, winY + 0.5, winW - 1, winH - 1, Math.max(0, winR - 0.5));
  ctx.strokeStyle = palette.isDarkStudio
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(0,0,0,0.06)';
  ctx.lineWidth = Math.max(1, 0.25 * u);
  ctx.stroke();
  ctx.restore();

  // 3. Bottom Flat Book Cover
  const { coverBox } = layout;
  ctx.save();
  if (coverImg) {
    const natW = coverImg.naturalWidth || coverImg.width;
    const natH = coverImg.naturalHeight || coverImg.height;
    if (isSilhouette) {
      const fitScale = Math.min(coverBox.w / natW, coverBox.h / natH);
      const dw = natW * fitScale;
      const dh = natH * fitScale;
      ctx.drawImage(
        coverImg,
        coverBox.x + (coverBox.w - dw) * 0.5,
        coverBox.y + (coverBox.h - dh) * 0.5,
        dw,
        dh,
      );
    } else {
      drawRoundedRectPath(ctx, coverBox.x, coverBox.y, coverBox.w, coverBox.h, coverBox.r);
      ctx.clip();
      const fillScale = Math.max(coverBox.w / natW, coverBox.h / natH);
      const dw = natW * fillScale;
      const dh = natH * fillScale;
      ctx.drawImage(
        coverImg,
        coverBox.x + (coverBox.w - dw) * 0.5,
        coverBox.y + (coverBox.h - dh) * 0.5,
        dw,
        dh,
      );
    }
  } else {
    drawRoundedRectPath(ctx, coverBox.x, coverBox.y, coverBox.w, coverBox.h, coverBox.r);
    ctx.clip();
    const fbGrad = ctx.createLinearGradient(
      coverBox.x,
      coverBox.y,
      coverBox.x + coverBox.w,
      coverBox.y + coverBox.h,
    );
    fbGrad.addColorStop(0, '#2B313D');
    fbGrad.addColorStop(1, '#171B23');
    ctx.fillStyle = fbGrad;
    ctx.fillRect(coverBox.x, coverBox.y, coverBox.w, coverBox.h);
    ctx.font = `700 ${(3.2 * u).toFixed(2)}px ${TITLE_FONT_STACK}`;
    ctx.fillStyle = '#EAECEF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateSingleLine(ctx, card.book.title, coverBox.w * 0.82),
      coverBox.x + coverBox.w * 0.5,
      coverBox.y + coverBox.h * 0.5,
    );
  }
  ctx.restore();

  // 4. Bottom Right Centered Book Metadata
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Book Title
  ctx.font = `700 ${layout.titleFontPx.toFixed(2)}px ${TITLE_FONT_STACK}`;
  ctx.fillStyle = palette.inkPrimary;
  for (let i = 0; i < layout.titleLines.length; i += 1) {
    ctx.fillText(
      layout.titleLines[i],
      layout.metaCenterX,
      layout.titleStartY + i * layout.titleLineH + layout.titleLineH * 0.5,
    );
  }

  // Author & Translator (separate lines)
  ctx.font = `500 ${layout.authorFontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
  ctx.fillStyle = palette.inkSecondary;
  for (let i = 0; i < layout.authorLines.length; i += 1) {
    ctx.fillText(
      layout.authorLines[i],
      layout.metaCenterX,
      layout.authorStartY + i * layout.authorLineH + layout.authorLineH * 0.5,
    );
  }

  // Publisher
  if (layout.publisherLine) {
    ctx.font = `400 ${layout.pubFontPx.toFixed(2)}px ${BODY_FONT_STACK}`;
    ctx.fillStyle = palette.inkMuted;
    ctx.fillText(
      layout.publisherLine,
      layout.metaCenterX,
      layout.pubY + layout.pubFontPx * 0.66,
    );
  }

  // ISBN
  if (layout.isbnLine) {
    ctx.font = `400 ${layout.isbnFontPx.toFixed(2)}px ${MONO_FONT_STACK}`;
    ctx.fillStyle = palette.inkMuted;
    ctx.fillText(
      layout.isbnLine,
      layout.metaCenterX,
      layout.isbnY + layout.isbnFontPx * 0.64,
    );
  }

  ctx.restore();
  ctx.restore();
}

function buildCardSvgGroup(
  idx: number,
  offsetX: number,
  offsetY: number,
  assets: PreparedCardAssets,
  layout: ComputedCardLayout,
  hasPaperPattern: boolean,
): string {
  const { palette, card, coverDataUrl, isSilhouette } = assets;
  const { cardW, cardH, outerR, winX, winY, winW, winH, winR, coverBox, u } = layout;

  const cardClipId = `card-clip-${idx}`;
  const winClipId = `win-clip-${idx}`;
  const coverClipId = `cov-clip-${idx}`;
  const winGradId = `win-grad-${idx}`;
  const sheenGradId = `sheen-grad-${idx}`;

  const iconScale = layout.iconPx / 24;
  const iconCx = layout.blockX + layout.iconPx * 0.5;
  const iconCy = layout.textStartY + layout.fontPx * 0.16 + layout.iconPx * 0.5;

  const lineStep = layout.fontPx * layout.lineHeight;
  const quoteTextNodes = layout.lines
    .map((item, i) => {
      if (!item.text) return '';
      const ly = layout.textStartY + i * lineStep + lineStep * 0.5;
      return `<text x="${(layout.blockX + item.indent).toFixed(2)}" y="${ly.toFixed(2)}" fill="${escapeXml(palette.studioInk)}" font-family="${escapeXml(BODY_FONT_STACK)}" font-size="${layout.fontPx.toFixed(2)}" dominant-baseline="central">${escapeXml(item.text)}</text>`;
    })
    .join('');

  const titleNodes = layout.titleLines
    .map((line, i) => {
      const ly = layout.titleStartY + i * layout.titleLineH + layout.titleLineH * 0.5;
      return `<text x="${layout.metaCenterX.toFixed(2)}" y="${ly.toFixed(2)}" fill="${escapeXml(palette.inkPrimary)}" font-family="${escapeXml(TITLE_FONT_STACK)}" font-weight="700" font-size="${layout.titleFontPx.toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`;
    })
    .join('');

  const authorNodes = layout.authorLines
    .map((line, i) => {
      const ly = layout.authorStartY + i * layout.authorLineH + layout.authorLineH * 0.5;
      return `<text x="${layout.metaCenterX.toFixed(2)}" y="${ly.toFixed(2)}" fill="${escapeXml(palette.inkSecondary)}" font-family="${escapeXml(BODY_FONT_STACK)}" font-weight="500" font-size="${layout.authorFontPx.toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(line)}</text>`;
    })
    .join('');

  const pubNode = layout.publisherLine
    ? `<text x="${layout.metaCenterX.toFixed(2)}" y="${(layout.pubY + layout.pubFontPx * 0.66).toFixed(2)}" fill="${escapeXml(palette.inkMuted)}" font-family="${escapeXml(BODY_FONT_STACK)}" font-size="${layout.pubFontPx.toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(layout.publisherLine)}</text>`
    : '';

  const isbnNode = layout.isbnLine
    ? `<text x="${layout.metaCenterX.toFixed(2)}" y="${(layout.isbnY + layout.isbnFontPx * 0.64).toFixed(2)}" fill="${escapeXml(palette.inkMuted)}" font-family="${escapeXml(MONO_FONT_STACK)}" font-size="${layout.isbnFontPx.toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(layout.isbnLine)}</text>`
    : '';

  const locNode = layout.locationText
    ? `<text x="${layout.locRightX.toFixed(2)}" y="${(layout.locY - layout.locFontPx * 0.25).toFixed(2)}" fill="${escapeXml(palette.studioInkMuted)}" font-family="${escapeXml(BODY_FONT_STACK)}" font-size="${layout.locFontPx.toFixed(2)}" text-anchor="end">${escapeXml(layout.locationText)}</text>`
    : '';

  const coverNode = coverDataUrl
    ? isSilhouette
      ? `<image href="${coverDataUrl}" x="${coverBox.x.toFixed(2)}" y="${coverBox.y.toFixed(2)}" width="${coverBox.w.toFixed(2)}" height="${coverBox.h.toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`
      : `<g clip-path="url(#${coverClipId})"><image href="${coverDataUrl}" x="${coverBox.x.toFixed(2)}" y="${coverBox.y.toFixed(2)}" width="${coverBox.w.toFixed(2)}" height="${coverBox.h.toFixed(2)}" preserveAspectRatio="xMidYMid slice" /></g>`
    : `<g clip-path="url(#${coverClipId})"><rect x="${coverBox.x.toFixed(2)}" y="${coverBox.y.toFixed(2)}" width="${coverBox.w.toFixed(2)}" height="${coverBox.h.toFixed(2)}" fill="#232833" /><text x="${(coverBox.x + coverBox.w * 0.5).toFixed(2)}" y="${(coverBox.y + coverBox.h * 0.5).toFixed(2)}" fill="#EAECEF" font-family="${escapeXml(TITLE_FONT_STACK)}" font-weight="700" font-size="${(3.2 * u).toFixed(2)}" text-anchor="middle" dominant-baseline="central">${escapeXml(card.book.title.slice(0, 8))}</text></g>`;

  const sheenStops = palette.isDarkStudio
    ? `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.09"/><stop offset="24%" stop-color="#FFFFFF" stop-opacity="0.06"/><stop offset="32%" stop-color="#000000" stop-opacity="0.13"/><stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.06"/><stop offset="80%" stop-color="#000000" stop-opacity="0.18"/><stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>`
    : `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.48"/><stop offset="26%" stop-color="#FFFFFF" stop-opacity="0.30"/><stop offset="34%" stop-color="#181410" stop-opacity="0.036"/><stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.34"/><stop offset="82%" stop-color="#181410" stop-opacity="0.04"/><stop offset="100%" stop-color="#181410" stop-opacity="0.055"/>`;

  return `
  <g transform="translate(${offsetX.toFixed(2)}, ${offsetY.toFixed(2)})">
    <defs>
      <clipPath id="${cardClipId}">
        <rect x="0" y="0" width="${cardW}" height="${cardH}" rx="${outerR.toFixed(2)}" ry="${outerR.toFixed(2)}" />
      </clipPath>
      <clipPath id="${winClipId}">
        <rect x="${winX.toFixed(2)}" y="${winY.toFixed(2)}" width="${winW.toFixed(2)}" height="${winH.toFixed(2)}" rx="${winR.toFixed(2)}" ry="${winR.toFixed(2)}" />
      </clipPath>
      <clipPath id="${coverClipId}">
        <rect x="${coverBox.x.toFixed(2)}" y="${coverBox.y.toFixed(2)}" width="${coverBox.w.toFixed(2)}" height="${coverBox.h.toFixed(2)}" rx="${coverBox.r.toFixed(2)}" ry="${coverBox.r.toFixed(2)}" />
      </clipPath>
      <radialGradient id="${winGradId}" cx="28%" cy="18%" r="92%">
        <stop offset="0%" stop-color="${escapeXml(palette.studioBg)}" />
        <stop offset="100%" stop-color="${escapeXml(palette.studioBgDeep)}" />
      </radialGradient>
      <linearGradient id="${sheenGradId}" x1="0%" y1="0%" x2="0%" y2="100%" gradientTransform="rotate(-26 0.5 0.5)">
        ${sheenStops}
      </linearGradient>
    </defs>

    <g clip-path="url(#${cardClipId})">
      <rect x="0" y="0" width="${cardW}" height="${cardH}" fill="${escapeXml(palette.cardBg)}" />
      ${hasPaperPattern ? `<rect x="0" y="0" width="${cardW}" height="${cardH}" fill="url(#paper-grain-pattern)" opacity="${palette.isLightStock ? '0.9' : '0.85'}" />` : ''}
      <rect x="0.5" y="0.5" width="${cardW - 1}" height="${cardH - 1}" rx="${Math.max(0, outerR - 0.5).toFixed(2)}" fill="none" stroke="${palette.isLightStock ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'}" stroke-width="${Math.max(1, 0.28 * u).toFixed(2)}" />

      <g clip-path="url(#${winClipId})">
        <rect x="${winX.toFixed(2)}" y="${winY.toFixed(2)}" width="${winW.toFixed(2)}" height="${winH.toFixed(2)}" fill="url(#${winGradId})" />
        <rect x="${(winX - winW * 0.2).toFixed(2)}" y="${(winY - winH * 0.2).toFixed(2)}" width="${(winW * 1.4).toFixed(2)}" height="${(winH * 1.4).toFixed(2)}" fill="url(#${sheenGradId})" />
        <g transform="translate(${iconCx.toFixed(2)}, ${iconCy.toFixed(2)}) rotate(180) scale(${iconScale.toFixed(4)}) translate(-12, -12)" fill="${escapeXml(palette.studioInkMuted)}" opacity="0.75">
          <path d="${QUOTE_PATH_1}" />
          <path d="${QUOTE_PATH_2}" />
        </g>
        ${quoteTextNodes}
        ${locNode}
        <rect x="${(winX + 0.5).toFixed(2)}" y="${(winY + 0.5).toFixed(2)}" width="${(winW - 1).toFixed(2)}" height="${(winH - 1).toFixed(2)}" rx="${Math.max(0, winR - 0.5).toFixed(2)}" fill="none" stroke="${palette.isDarkStudio ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}" stroke-width="${Math.max(1, 0.25 * u).toFixed(2)}" />
      </g>

      ${coverNode}
      ${titleNodes}
      ${authorNodes}
      ${pubNode}
      ${isbnNode}
    </g>
  </g>`;
}

export async function renderQuoteCardsExport(
  options: ExportCardsOptions,
): Promise<ExportedFileResult> {
  const {
    cards,
    format,
    rounded,
    columns,
    gapPreset,
    backgroundMode,
    backgroundColor,
    labels,
  } = options;

  if (cards.length === 0) {
    throw new Error('No cards selected for export');
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with currently available fonts
    }
  }

  const count = cards.length;
  const cols = Math.max(1, Math.min(columns, count));
  const rows = Math.ceil(count / cols);

  // Pick crisp print card width while staying well within browser canvas memory limits
  const cardW = count === 1 ? 1080 : count <= 4 ? 900 : count <= 9 ? 750 : 600;
  const cardH = Math.round((cardW * 4) / 3);
  const gapPx = Math.round(cardW * GAP_RATIO_MAP[gapPreset]);

  const totalW = cols * cardW + (cols + 1) * gapPx;
  const totalH = rows * cardH + (rows + 1) * gapPx;

  const preparedList = await Promise.all(cards.map(prepareSingleCardAssets));

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = 16;
  measureCanvas.height = 16;
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const layouts = preparedList.map((item) =>
    computeCardLayout(measureCtx, item.card, cardW, rounded, labels),
  );

  const paperUrl = getFinePaperTextureUrl();

  if (format === 'svg') {
    const tileSize = Math.round((cardW / 340) * 128);
    const patternDef = paperUrl
      ? `<defs><pattern id="paper-grain-pattern" patternUnits="userSpaceOnUse" width="${tileSize}" height="${tileSize}"><image href="${paperUrl}" x="0" y="0" width="${tileSize}" height="${tileSize}" /></pattern></defs>`
      : '';

    const bgRect =
      backgroundMode === 'color'
        ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${escapeXml(backgroundColor)}" />`
        : '';

    const cardGroups = preparedList
      .map((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ox = gapPx + col * (cardW + gapPx);
        const oy = gapPx + row * (cardH + gapPx);
        return buildCardSvgGroup(idx, ox, oy, item, layouts[idx], Boolean(paperUrl));
      })
      .join('\n');

    const svgText = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
  ${patternDef}
  ${bgRect}
  ${cardGroups}
</svg>`;

    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    return {
      format: 'svg',
      blob,
      svgText,
      width: totalW,
      height: totalH,
    };
  }

  // PNG Canvas Rendering
  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create export canvas');
  }

  ctx.clearRect(0, 0, totalW, totalH);
  if (backgroundMode === 'color') {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, totalW, totalH);
  }

  let paperPattern: CanvasPattern | null = null;
  if (paperUrl) {
    try {
      const paperImg = await loadImageElement(paperUrl);
      paperPattern = ctx.createPattern(paperImg, 'repeat');
    } catch {
      paperPattern = null;
    }
  }

  for (let idx = 0; idx < preparedList.length; idx += 1) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = gapPx + col * (cardW + gapPx);
    const oy = gapPx + row * (cardH + gapPx);
    drawCardOnCanvas(ctx, ox, oy, preparedList[idx], layouts[idx], paperPattern);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG'))),
      'image/png',
    );
  });

  return {
    format: 'png',
    blob,
    width: totalW,
    height: totalH,
  };
}

export async function saveExportedCardsFile(
  result: ExportedFileResult,
  defaultFilename: string,
): Promise<boolean> {
  const inTauri =
    isTauriBuild ||
    (typeof window !== 'undefined' &&
      Boolean(
        (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__,
      ));

  if (inTauri) {
    try {
      const ext = result.format;
      const filePath = await save({
        defaultPath: defaultFilename,
        filters: [
          {
            name: ext === 'png' ? 'PNG Image' : 'SVG Vector',
            extensions: [ext],
          },
        ],
      });

      if (!filePath) {
        return false;
      }

      if (result.format === 'svg' && result.svgText !== undefined) {
        await writeTextFile(filePath, result.svgText);
      } else {
        const buffer = await result.blob.arrayBuffer();
        await writeFile(filePath, new Uint8Array(buffer));
      }
      return true;
    } catch {
      // Fall back to standard browser download / Web Share on mobile WebViews
    }
  }

  const url = window.URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = defaultFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
  return true;
}
