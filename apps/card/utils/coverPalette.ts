'use client';

import { useEffect, useState } from 'react';
import { isTauriBuild } from '@/lib/utils';

export type ArchivalStockId =
  | 'porcelain'
  | 'graphite'
  | 'pine'
  | 'indigo'
  | 'apricot'
  | 'umber'
  | 'claret'
  | 'olive';

export interface VibrantPalette {
  /** Curated archival cardstock family */
  stockId: ArchivalStockId;
  /** Flat matte archival cardstock color */
  cardBg: string;
  /** High-contrast sunlit studio backdrop for the 1:1 photographic window */
  studioBg: string;
  /** Secondary depth tone for soft studio sunlight falloff */
  studioBgDeep: string;
  /** Crisp primary ink inside the 1:1 studio window */
  studioInk: string;
  /** Muted secondary ink inside the 1:1 studio window */
  studioInkMuted: string;
  /** Whether the 1:1 studio window uses a dark backdrop */
  isDarkStudio: boolean;
  /** Complementary framed inset panel color (legacy alias) */
  insetBg: string;
  /** Primary editorial ink color on outer cardstock */
  inkPrimary: string;
  /** Secondary metadata ink color on outer cardstock */
  inkSecondary: string;
  /** Muted colophon / caption ink color on outer cardstock */
  inkMuted: string;
  /** Subtle 1px architectural hairline rule */
  ruleColor: string;
  /** Emphasized 1px border / scrollbar thumb */
  ruleStrong: string;
  /** Whether outer cardstock is light/warm-bright */
  isLightStock: boolean;
  /** Legacy compatibility fields kept intact for VolumetricSpotlight & callers */
  wallDeep: string;
  wallShadow: string;
  wallConeEdge: string;
  wallLit: string;
  wallCore: string;
  wallPool: string;
  wallHotspot: string;
  highlight: string;
  primary: string;
  secondary: string;
  accentSoft: string;
  badgeBg: string;
  badgeText: string;
  stageGlow: string;
}

const STORAGE_CACHE_KEY = 'card_cover_palettes_editorial_v16';

const FALLBACK_STOCKS: ArchivalStockId[] = [
  'indigo',
  'porcelain',
  'pine',
  'apricot',
  'graphite',
  'umber',
  'claret',
  'olive',
];

interface ArchivalStockSpec {
  cardBg: string;
  studioBg: string;
  studioBgDeep: string;
  studioInk: string;
  studioInkMuted: string;
  isDarkStudio: boolean;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  ruleColor: string;
  ruleStrong: string;
  isLightStock: boolean;
  stageGlow: string;
}

const ARCHIVAL_STOCKS: Record<ArchivalStockId, ArchivalStockSpec> = {
  porcelain: {
    cardBg: '#ECE8E0',
    studioBg: '#F8F6F1',
    studioBgDeep: '#EFECE4',
    studioInk: '#1D1B18',
    studioInkMuted: 'rgba(29, 27, 24, 0.56)',
    isDarkStudio: false,
    inkPrimary: '#201E1B',
    inkSecondary: 'rgba(32, 30, 27, 0.64)',
    inkMuted: 'rgba(32, 30, 27, 0.44)',
    ruleColor: 'rgba(32, 30, 27, 0.14)',
    ruleStrong: 'rgba(32, 30, 27, 0.30)',
    isLightStock: true,
    stageGlow: 'rgba(239, 236, 230, 0.08)',
  },
  graphite: {
    cardBg: '#2B2A27',
    studioBg: '#E4E2DC',
    studioBgDeep: '#D5D2CA',
    studioInk: '#1C1B19',
    studioInkMuted: 'rgba(28, 27, 25, 0.56)',
    isDarkStudio: false,
    inkPrimary: '#EEEDE8',
    inkSecondary: 'rgba(238, 237, 232, 0.66)',
    inkMuted: 'rgba(238, 237, 232, 0.44)',
    ruleColor: 'rgba(238, 237, 232, 0.14)',
    ruleStrong: 'rgba(238, 237, 232, 0.30)',
    isLightStock: false,
    stageGlow: 'rgba(180, 178, 170, 0.08)',
  },
  pine: {
    cardBg: '#384B47',
    studioBg: '#DCE6E3',
    studioBgDeep: '#CAD8D4',
    studioInk: '#162421',
    studioInkMuted: 'rgba(22, 36, 33, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#EFEFE9',
    inkSecondary: 'rgba(239, 239, 233, 0.68)',
    inkMuted: 'rgba(239, 239, 233, 0.45)',
    ruleColor: 'rgba(239, 239, 233, 0.15)',
    ruleStrong: 'rgba(239, 239, 233, 0.32)',
    isLightStock: false,
    stageGlow: 'rgba(92, 132, 122, 0.12)',
  },
  indigo: {
    cardBg: '#26324A',
    studioBg: '#DCE2EE',
    studioBgDeep: '#C9D2E3',
    studioInk: '#161F30',
    studioInkMuted: 'rgba(22, 31, 48, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#EAECF1',
    inkSecondary: 'rgba(234, 236, 241, 0.66)',
    inkMuted: 'rgba(234, 236, 241, 0.44)',
    ruleColor: 'rgba(234, 236, 241, 0.16)',
    ruleStrong: 'rgba(234, 236, 241, 0.34)',
    isLightStock: false,
    stageGlow: 'rgba(78, 102, 152, 0.14)',
  },
  apricot: {
    cardBg: '#EE986A',
    studioBg: '#F6E6DC',
    studioBgDeep: '#ECD5C6',
    studioInk: '#241711',
    studioInkMuted: 'rgba(36, 23, 17, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#1F1714',
    inkSecondary: 'rgba(31, 23, 20, 0.68)',
    inkMuted: 'rgba(31, 23, 20, 0.46)',
    ruleColor: 'rgba(31, 23, 20, 0.16)',
    ruleStrong: 'rgba(31, 23, 20, 0.34)',
    isLightStock: true,
    stageGlow: 'rgba(238, 152, 106, 0.11)',
  },
  umber: {
    cardBg: '#4A3519',
    studioBg: '#EDE3D2',
    studioBgDeep: '#DFD1BA',
    studioInk: '#24190B',
    studioInkMuted: 'rgba(36, 25, 11, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#ECE4D6',
    inkSecondary: 'rgba(236, 228, 214, 0.68)',
    inkMuted: 'rgba(236, 228, 214, 0.45)',
    ruleColor: 'rgba(236, 228, 214, 0.16)',
    ruleStrong: 'rgba(236, 228, 214, 0.34)',
    isLightStock: false,
    stageGlow: 'rgba(148, 108, 54, 0.12)',
  },
  claret: {
    cardBg: '#472528',
    studioBg: '#ECDFE1',
    studioBgDeep: '#DECBCF',
    studioInk: '#281316',
    studioInkMuted: 'rgba(40, 19, 22, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#F0EAE6',
    inkSecondary: 'rgba(240, 234, 230, 0.68)',
    inkMuted: 'rgba(240, 234, 230, 0.45)',
    ruleColor: 'rgba(240, 234, 230, 0.16)',
    ruleStrong: 'rgba(240, 234, 230, 0.34)',
    isLightStock: false,
    stageGlow: 'rgba(136, 68, 72, 0.12)',
  },
  olive: {
    cardBg: '#3C4535',
    studioBg: '#E1E6DC',
    studioBgDeep: '#CFD7C8',
    studioInk: '#1A2116',
    studioInkMuted: 'rgba(26, 33, 22, 0.58)',
    isDarkStudio: false,
    inkPrimary: '#EDEDEA',
    inkSecondary: 'rgba(237, 237, 234, 0.68)',
    inkMuted: 'rgba(237, 237, 234, 0.45)',
    ruleColor: 'rgba(237, 237, 234, 0.16)',
    ruleStrong: 'rgba(237, 237, 234, 0.34)',
    isLightStock: false,
    stageGlow: 'rgba(104, 118, 92, 0.11)',
  },
};

const memoryCache = new Map<string, VibrantPalette>();
let storageLoaded = false;

function isCompletePalette(v: unknown): v is VibrantPalette {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<VibrantPalette>;
  return !!(
    p.stockId &&
    p.cardBg &&
    p.studioBg &&
    p.studioBgDeep &&
    p.studioInk &&
    p.studioInkMuted &&
    typeof p.isDarkStudio === 'boolean' &&
    p.inkPrimary &&
    p.inkSecondary &&
    p.inkMuted &&
    p.ruleColor &&
    p.ruleStrong &&
    typeof p.isLightStock === 'boolean' &&
    p.stageGlow
  );
}

function loadStorageCache() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (isCompletePalette(v)) {
        memoryCache.set(k, v);
      }
    });
  } catch {
    // Ignore storage read errors
  }
}

function saveToCache(key: string, palette: VibrantPalette) {
  memoryCache.set(key, palette);
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, VibrantPalette> = {};
    // Cap persisted entries at 200
    const entries = Array.from(memoryCache.entries()).slice(-200);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

function hashSeedToStock(seed: string): ArchivalStockId {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return FALLBACK_STOCKS[Math.abs(hash) % FALLBACK_STOCKS.length];
}

function buildArchivalPalette(stockId: ArchivalStockId): VibrantPalette {
  const s = ARCHIVAL_STOCKS[stockId];
  return {
    stockId,
    cardBg: s.cardBg,
    studioBg: s.studioBg,
    studioBgDeep: s.studioBgDeep,
    studioInk: s.studioInk,
    studioInkMuted: s.studioInkMuted,
    isDarkStudio: s.isDarkStudio,
    insetBg: s.studioBg,
    inkPrimary: s.inkPrimary,
    inkSecondary: s.inkSecondary,
    inkMuted: s.inkMuted,
    ruleColor: s.ruleColor,
    ruleStrong: s.ruleStrong,
    isLightStock: s.isLightStock,
    wallDeep: s.cardBg,
    wallShadow: s.cardBg,
    wallConeEdge: s.cardBg,
    wallLit: s.cardBg,
    wallCore: s.cardBg,
    wallPool: s.cardBg,
    wallHotspot: s.cardBg,
    highlight: s.cardBg,
    primary: s.cardBg,
    secondary: s.studioBg,
    accentSoft: s.inkSecondary,
    badgeBg: 'transparent',
    badgeText: s.inkSecondary,
    stageGlow: s.stageGlow,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function normHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

/** Shortest signed angular delta from `from` to `to` in [-180, 180] */
function hueDelta(from: number, to: number): number {
  let d = normHue(to) - normHue(from);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function hslToRgb(h: number, sPercent: number, lPercent: number): [number, number, number] {
  const hn = normHue(h) / 360;
  const s = clamp(sPercent, 0, 100) / 100;
  const l = clamp(lPercent, 0, 100) / 100;

  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ];
}

function hslToHex(h: number, sPercent: number, lPercent: number): string {
  const [r, g, b] = hslToRgb(h, sPercent, lPercent);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

function hslToRgba(h: number, sPercent: number, lPercent: number, alpha: number): string {
  const [r, g, b] = hslToRgb(h, sPercent, lPercent);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface CoverColorProfile {
  hue: number;
  sat: number;
  avgLum: number;
  chromaticRatio: number;
  secondaryHue: number | null;
  secondarySat: number;
}

function selectStockFromCoverTheme(
  hue: number,
  sat: number,
  avgLum: number,
): ArchivalStockId {
  if ((avgLum >= 0.62 && sat < 0.28) || (avgLum >= 0.46 && sat < 0.22)) {
    return 'porcelain';
  }
  if (sat < 0.10) {
    return avgLum >= 0.52 ? 'porcelain' : 'graphite';
  }

  const h = normHue(Math.round(hue));
  if (h >= 10 && h < 38 && (avgLum >= 0.36 || sat >= 0.34)) return 'apricot';
  if (h >= 28 && h < 66) return sat >= 0.28 ? 'umber' : 'olive';
  if (h >= 66 && h < 132) return 'olive';
  if (h >= 132 && h < 198) return 'pine';
  if (h >= 198 && h < 292) return 'indigo';
  return 'claret';
}

/**
 * Dynamically synthesizes both outer archival cardstock (`cardBg`) and the inner
 * 4:3 studio window (`studioBg` / `studioBgDeep`) directly from the cover's extracted
 * primary & secondary color clusters, while maintaining rich mid-to-deep studio depth
 * and high-contrast editorial typography.
 */
function buildDynamicPaletteFromCover(profile: CoverColorProfile): VibrantPalette {
  const { hue, sat, avgLum, chromaticRatio, secondaryHue } = profile;
  const stockId = selectStockFromCoverTheme(hue, sat, avgLum);
  const h = normHue(hue);

  let cardH = h;
  let cardS = 22;
  let cardL = 24;
  let isLightStock = false;

  let studioH = h;
  let studioS = 18;
  let studioL = 90;
  let studioDeepL = 84;
  const isDarkStudio = false;

  const isMonochrome = chromaticRatio < 0.06 || sat < 0.09;
  const isHighKeyPaper = !isMonochrome && ((avgLum >= 0.66 && sat < 0.32) || (avgLum >= 0.58 && sat < 0.20));
  const isWarmRisograph = !isMonochrome && h >= 8 && h <= 36 && sat >= 0.38 && avgLum >= 0.40;

  if (isMonochrome) {
    if (avgLum >= 0.54) {
      // Bright B&W / minimalist white book -> warm porcelain cardstock + airy off-white reading window
      isLightStock = true;
      cardH = 38;
      cardS = 15;
      cardL = 91;
      studioH = 38;
      studioS = 14;
      studioL = 97;
      studioDeepL = 93;
    } else {
      // Dark B&W / noir book -> matte charcoal cardstock + soft pale stone reading window
      isLightStock = false;
      cardH = 34;
      cardS = 7;
      cardL = 17;
      studioH = 36;
      studioS = 9;
      studioL = 89;
      studioDeepL = 83;
    }
  } else if (isHighKeyPaper) {
    // Pale/white cover with chromatic illustration -> tinted archival white cardstock + lighter airy window
    isLightStock = true;
    cardH = h;
    cardS = clamp(sat * 38, 10, 18);
    cardL = 91;

    const nudge = secondaryHue !== null ? clamp(hueDelta(cardH, secondaryHue) * 0.2, -10, 10) : 0;
    studioH = normHue(cardH + nudge);
    studioS = clamp(sat * 36, 10, 18);
    studioL = 97;
    studioDeepL = 93;
  } else if (isWarmRisograph) {
    // Bright coral/apricot/terracotta cover -> warm risograph cardstock + soft pale peach-cream window
    isLightStock = true;
    cardH = h;
    cardS = clamp(sat * 92, 56, 74);
    cardL = clamp(62 + (avgLum - 0.40) * 18, 63, 70);

    const nudge = secondaryHue !== null ? clamp(hueDelta(cardH, secondaryHue) * 0.2, -10, 10) : 0;
    studioH = normHue(cardH + nudge);
    studioS = clamp(sat * 48, 24, 38);
    studioL = 92;
    studioDeepL = 86;
  } else {
    // General chromatic cover -> rich cover-matched matte cardstock + softly tinted light same-hue reading window
    isLightStock = false;
    cardH = h;
    cardS = clamp(sat * 62, 18, 42);
    cardL = clamp(18 + avgLum * 12, 19, 28);

    const nudge =
      secondaryHue !== null
        ? clamp(hueDelta(cardH, secondaryHue) * 0.2, -12, 12)
        : 0;
    studioH = normHue(cardH + nudge);
    studioS = clamp(cardS * 0.62, 13, 28);
    studioL = 90;
    studioDeepL = 84;
  }

  const cardBg = hslToHex(cardH, cardS, cardL);
  const studioBg = hslToHex(studioH, studioS, studioL);
  const studioBgDeep = hslToHex(studioH, clamp(studioS + 4, 10, 52), studioDeepL);

  const studioInk = isDarkStudio
    ? hslToHex(studioH, clamp(studioS * 0.4, 8, 26), 95)
    : hslToHex(studioH, clamp(studioS * 0.85, 12, 28), 14);
  const studioInkMuted = isDarkStudio
    ? hslToRgba(studioH, clamp(studioS * 0.35, 8, 24), 94, 0.74)
    : hslToRgba(studioH, clamp(studioS * 0.75, 10, 26), 16, 0.56);

  const inkPrimary = isLightStock
    ? hslToHex(cardH, clamp(cardS * 0.45, 8, 24), 12)
    : hslToHex(cardH, clamp(cardS * 0.32, 6, 20), 93);
  const inkSecondary = isLightStock
    ? hslToRgba(cardH, clamp(cardS * 0.4, 8, 22), 13, 0.66)
    : hslToRgba(cardH, clamp(cardS * 0.3, 6, 18), 93, 0.68);
  const inkMuted = isLightStock
    ? hslToRgba(cardH, clamp(cardS * 0.35, 8, 20), 13, 0.46)
    : hslToRgba(cardH, clamp(cardS * 0.28, 6, 18), 93, 0.46);
  const ruleColor = isLightStock
    ? hslToRgba(cardH, clamp(cardS * 0.35, 8, 20), 14, 0.15)
    : hslToRgba(cardH, clamp(cardS * 0.28, 6, 18), 93, 0.16);
  const ruleStrong = isLightStock
    ? hslToRgba(cardH, clamp(cardS * 0.35, 8, 20), 14, 0.32)
    : hslToRgba(cardH, clamp(cardS * 0.28, 6, 18), 93, 0.34);

  const stageGlow = hslToRgba(cardH, clamp(cardS + 10, 12, 48), isLightStock ? 72 : 42, 0.12);

  return {
    stockId,
    cardBg,
    studioBg,
    studioBgDeep,
    studioInk,
    studioInkMuted,
    isDarkStudio,
    insetBg: studioBg,
    inkPrimary,
    inkSecondary,
    inkMuted,
    ruleColor,
    ruleStrong,
    isLightStock,
    wallDeep: cardBg,
    wallShadow: cardBg,
    wallConeEdge: cardBg,
    wallLit: cardBg,
    wallCore: cardBg,
    wallPool: cardBg,
    wallHotspot: cardBg,
    highlight: cardBg,
    primary: cardBg,
    secondary: studioBg,
    accentSoft: inkSecondary,
    badgeBg: 'transparent',
    badgeText: inkSecondary,
    stageGlow,
  };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [h * 60, s, l];
}

function extractCoverColorProfile(
  img: HTMLImageElement,
): CoverColorProfile | null {
  const size = 40;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const binWeights = new Float64Array(24);
  const binSinSum = new Float64Array(24);
  const binCosSum = new Float64Array(24);
  const binSatSum = new Float64Array(24);

  let validPixelCount = 0;
  let chromaticPixelCount = 0;
  let lumSum = 0;
  let lumCount = 0;

  // Sample inner [15%..85%] region for average luminance so outer studio white margins don't skew lightness
  const c0 = Math.floor(size * 0.15);
  const c1 = Math.ceil(size * 0.85);

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;

    const pxIdx = i / 4;
    const x = pxIdx % size;
    const y = (pxIdx - x) / size;

    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (x >= c0 && x < c1 && y >= c0 && y < c1) {
      lumSum += l;
      lumCount += 1;
    }

    if (l < 0.08 || l > 0.92) continue;
    validPixelCount += 1;

    if (s < 0.09) continue;
    chromaticPixelCount += 1;

    const midLightWeight = Math.max(0.15, 1 - Math.abs(l - 0.46) * 1.35);
    const weight = Math.pow(s, 1.35) * midLightWeight;
    const bin = Math.min(23, Math.floor(h / 15));
    const rad = (h * Math.PI) / 180;

    binWeights[bin] += weight;
    binSinSum[bin] += Math.sin(rad) * weight;
    binCosSum[bin] += Math.cos(rad) * weight;
    binSatSum[bin] += s * weight;
  }

  const avgLum = lumCount > 0 ? lumSum / lumCount : 0.42;
  const chromaticRatio = validPixelCount > 0 ? chromaticPixelCount / validPixelCount : 0;

  if (validPixelCount > 20 && chromaticRatio < 0.05) {
    return {
      hue: 210,
      sat: 0.04,
      avgLum,
      chromaticRatio,
      secondaryHue: null,
      secondarySat: 0,
    };
  }

  const smoothedScores = new Float64Array(24);
  let bestBin = -1;
  let bestScore = 0;
  for (let b = 0; b < 24; b += 1) {
    const prev = (b + 23) % 24;
    const next = (b + 1) % 24;
    const smoothed = binWeights[b] + 0.35 * (binWeights[prev] + binWeights[next]);
    smoothedScores[b] = smoothed;
    if (smoothed > bestScore) {
      bestScore = smoothed;
      bestBin = b;
    }
  }

  if (bestBin === -1 || binWeights[bestBin] <= 0.01) {
    return {
      hue: 210,
      sat: 0.05,
      avgLum,
      chromaticRatio,
      secondaryHue: null,
      secondarySat: 0,
    };
  }

  const computeBinHueSat = (bin: number) => {
    const prev = (bin + 23) % 24;
    const next = (bin + 1) % 24;
    const totalW = binWeights[bin] + 0.35 * (binWeights[prev] + binWeights[next]);
    const sinAvg =
      (binSinSum[bin] + 0.35 * (binSinSum[prev] + binSinSum[next])) / totalW;
    const cosAvg =
      (binCosSum[bin] + 0.35 * (binCosSum[prev] + binCosSum[next])) / totalW;
    const satAvg =
      (binSatSum[bin] + 0.35 * (binSatSum[prev] + binSatSum[next])) / totalW;
    let avgHue = (Math.atan2(sinAvg, cosAvg) * 180) / Math.PI;
    if (avgHue < 0) avgHue += 360;
    return { hue: avgHue, sat: satAvg };
  };

  const primary = computeBinHueSat(bestBin);

  // Find a genuine secondary chromatic cluster at least 45° away from primary
  let secondBin = -1;
  let secondScore = 0;
  for (let b = 0; b < 24; b += 1) {
    const dist = Math.min(Math.abs(b - bestBin), 24 - Math.abs(b - bestBin));
    if (dist < 3) continue;
    if (smoothedScores[b] > secondScore) {
      secondScore = smoothedScores[b];
      secondBin = b;
    }
  }

  let secondaryHue: number | null = null;
  let secondarySat = 0;
  if (secondBin !== -1 && secondScore >= bestScore * 0.16 && binWeights[secondBin] > 0.02) {
    const sec = computeBinHueSat(secondBin);
    secondaryHue = sec.hue;
    secondarySat = sec.sat;
  }

  return {
    hue: primary.hue,
    sat: primary.sat,
    avgLum,
    chromaticRatio,
    secondaryHue,
    secondarySat,
  };
}

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const PROD_WEB_ORIGIN =
  process.env.NEXT_PUBLIC_BASE_URL || 'https://break.white-noise.online';

function decodeBlobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image blob'));
    };
    img.src = objectUrl;
  });
}

function loadDataOrBlobImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = url;
  });
}

async function fetchImageViaCors(
  url: string,
  cacheMode: RequestCache = 'no-store',
): Promise<HTMLImageElement> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(url, {
      mode: 'cors',
      cache: cacheMode,
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    if (!blob.size) {
      throw new Error('Empty image blob');
    }
    const img = await decodeBlobToImage(blob);
    // Verify canvas pixel access is untainted
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const ctx = probe.getContext('2d');
    ctx?.drawImage(img, 0, 0, 1, 1);
    ctx?.getImageData(0, 0, 1, 1);
    return img;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pure-Web untainted cover loader (zero native Rust HTTP crates / zero APK bloat!):
 * 1. Uses `fetch(..., { mode: 'cors', cache: 'no-store' })` -> `Blob` to bypass Chromium/Android WebView's
 *    poisoned non-CORS `<img>` cache and Service Worker opaque `status: 0` cache entries.
 * 2. Falls back to Web CORS image proxies (same-origin `/api/card/cover-proxy`, `wsrv.nl`, and
 *    the deployed production `/api/card/cover-proxy`) when third-party image hosts lack CORS headers.
 */
export function loadCoverImageForCanvas(coverUrl: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(coverUrl);
  if (existing) return existing;

  const promise = (async () => {
    if (coverUrl.startsWith('data:') || coverUrl.startsWith('blob:')) {
      return loadDataOrBlobImage(coverUrl);
    }

    // 1. Direct CORS fetch bypassing poisoned `<img>` non-CORS cache
    try {
      return await fetchImageViaCors(coverUrl, 'no-store');
    } catch {
      // Fall through to Web CORS proxy chain for non-CORS hosts
    }

    if (!/^https?:\/\//i.test(coverUrl)) {
      throw new Error('Unsupported cover URL');
    }

    const encoded = encodeURIComponent(coverUrl);
    const inTauriEnv =
      isTauriBuild ||
      (typeof window !== 'undefined' &&
        (Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__) ||
          window.location.protocol === 'tauri:' ||
          window.location.hostname.endsWith('tauri.localhost')));

    const proxyCandidates = inTauriEnv
      ? [
          `${PROD_WEB_ORIGIN.replace(/\/$/, '')}/api/card/cover-proxy?url=${encoded}`,
          `https://wsrv.nl/?url=${encoded}`,
          `https://images.weserv.nl/?url=${encoded}`,
        ]
      : [
          `/api/card/cover-proxy?url=${encoded}`,
          `https://wsrv.nl/?url=${encoded}`,
        ];

    try {
      return await Promise.any(
        proxyCandidates.map((candidate) => fetchImageViaCors(candidate, 'default')),
      );
    } catch {
      throw new Error('Unable to load untainted cover image');
    }
  })();

  promise.catch(() => {
    imagePromiseCache.delete(coverUrl);
  });

  if (imagePromiseCache.size > 120) {
    const oldestKey = imagePromiseCache.keys().next().value;
    if (oldestKey) imagePromiseCache.delete(oldestKey);
  }
  imagePromiseCache.set(coverUrl, promise);
  return promise;
}

export function getInitialVibrantPalette(
  coverUrl: string | undefined,
  seed: string,
): VibrantPalette {
  loadStorageCache();
  const cacheKey = coverUrl || seed;
  const cached = memoryCache.get(cacheKey);
  if (isCompletePalette(cached)) return cached;
  return buildArchivalPalette(hashSeedToStock(seed));
}

export async function resolveVibrantPaletteAsync(
  coverUrl: string | undefined,
  seed: string,
): Promise<VibrantPalette> {
  loadStorageCache();
  const cacheKey = coverUrl || seed;
  const cached = memoryCache.get(cacheKey);
  if (isCompletePalette(cached)) return cached;

  if (coverUrl) {
    try {
      const img = await loadCoverImageForCanvas(coverUrl);
      const profile = extractCoverColorProfile(img);
      if (profile) {
        const palette = buildDynamicPaletteFromCover(profile);
        saveToCache(coverUrl, palette);
        return palette;
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  const fallback = buildArchivalPalette(hashSeedToStock(seed));
  if (coverUrl) saveToCache(coverUrl, fallback);
  return fallback;
}

export function useVibrantCoverPalette(
  coverUrl: string | undefined,
  seed: string,
): VibrantPalette {
  loadStorageCache();
  const cacheKey = coverUrl || seed;

  const [extracted, setExtracted] = useState<{
    key: string;
    palette: VibrantPalette;
  } | null>(() => {
    const cached = memoryCache.get(cacheKey);
    return isCompletePalette(cached) ? { key: cacheKey, palette: cached } : null;
  });

  useEffect(() => {
    if (!coverUrl) return;
    if (isCompletePalette(memoryCache.get(coverUrl))) return;

    let cancelled = false;

    const runExtraction = async () => {
      try {
        const img = await loadCoverImageForCanvas(coverUrl);
        const profile = extractCoverColorProfile(img);
        if (!cancelled && profile) {
          const palette = buildDynamicPaletteFromCover(profile);
          saveToCache(coverUrl, palette);
          setExtracted({ key: cacheKey, palette });
          return;
        }
      } catch {
        // Fall through to deterministic archival stock fallback
      }

      if (!cancelled) {
        const fallback = buildArchivalPalette(hashSeedToStock(seed));
        saveToCache(coverUrl, fallback);
        setExtracted({ key: cacheKey, palette: fallback });
      }
    };

    void runExtraction();

    return () => {
      cancelled = true;
    };
  }, [coverUrl, cacheKey, seed]);

  if (extracted && extracted.key === cacheKey) {
    return extracted.palette;
  }
  return getInitialVibrantPalette(coverUrl, seed);
}
