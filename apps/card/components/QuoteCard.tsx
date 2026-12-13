'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { QuoteWithBook } from '@haveabreak/card/types';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import { getFinePaperTextureUrl } from '@haveabreak/card/utils/wallTexture';
import { useRouter } from '@/i18n/routing';
import { useLocale, useTranslations } from 'next-intl';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@haveabreak/ui/components/ui/context-menu';
import { Edit3, Trash2, Quote, Copy, Download } from 'lucide-react';
import { formatQuoteForCopy, useCopyQuote } from '@haveabreak/card/utils/copyQuote';
import { getQuoteWindowMetrics } from '@haveabreak/card/utils/quoteTypography';
import BookCover from './BookCover';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface QuoteCardProps {
  card: QuoteWithBook;
  isActive?: boolean;
  isLampOn?: boolean;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onExport?: (card: QuoteWithBook) => void;
  isFullscreen?: boolean;
  fillContainer?: boolean;
  /** Toggle outer card rounded corners (used in export preview & card rendering) */
  rounded?: boolean;
  /** Disable navigation/context menu in static previews */
  interactive?: boolean;
  onClick?: () => void;
}

export default function QuoteCard({
  card,
  isActive = true,
  onEdit,
  onDelete,
  onExport,
  isFullscreen = false,
  fillContainer = false,
  rounded = true,
  interactive = true,
  onClick,
}: QuoteCardProps) {
  const { content, book, chapter, page } = card;
  const router = useRouter();
  const t = useTranslations();
  const locale = useLocale();
  const { copyQuote } = useCopyQuote({
    copied: t('common.copied'),
    copyFailed: t('common.copyFailed'),
  });

  const palette = useVibrantCoverPalette(book.cover, `${book.id}-${book.title}`);
  const paperTextureUrl = useMemo(
    () => (typeof window !== 'undefined' ? getFinePaperTextureUrl() : ''),
    [],
  );

  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const textStageRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const windowMetrics = useMemo(() => getQuoteWindowMetrics(content), [content]);

  const [fitState, setFitState] = useState<{
    fontPx: number;
    lineHeight: number;
    scrollable: boolean;
    clampLines: number | null;
    compactCenter: boolean;
  }>({
    fontPx: 16,
    lineHeight: 1.76,
    scrollable: false,
    clampLines: null,
    compactCenter: false,
  });

  // Bounded adaptive font fitting:
  // - Scales font up moderately for short quotes (with extra 4-side window padding) so it looks balanced
  // - Scales font down for longer quotes down to a readable floor, then preserves vertical scrolling
  useIsomorphicLayoutEffect(() => {
    const cardEl = cardContainerRef.current;
    const stageEl = textStageRef.current;
    const pEl = paragraphRef.current;
    if (!stageEl || !pEl) return;

    const computeFit = () => {
      const cardW = cardEl?.clientWidth || stageEl.clientWidth / 0.82;
      const stageW = stageEl.clientWidth;
      const stageH = stageEl.clientHeight;
      if (cardW <= 8 || stageW <= 8 || stageH <= 8) return;

      // Clear any previous static line clamp before measuring raw scrollHeight
      pEl.style.display = 'block';
      pEl.style.webkitLineClamp = 'unset';
      pEl.style.overflow = 'visible';

      const rawMin = cardW * windowMetrics.minFontCardRatio;
      const rawMax = cardW * windowMetrics.maxFontCardRatio;
      const minFont = interactive ? Math.max(12.2, rawMin) : rawMin;
      const maxFont = Math.max(
        minFont + 1,
        interactive ? Math.min(24.5, rawMax) : rawMax,
      );

      const applyCandidate = (fontPx: number) => {
        const ratio =
          maxFont > minFont ? (fontPx - minFont) / (maxFont - minFont) : 0;
        const lh = 1.82 - ratio * 0.16; // 1.82 at dense small size -> 1.66 at calm display size
        pEl.style.fontSize = `${fontPx.toFixed(2)}px`;
        pEl.style.lineHeight = lh.toFixed(3);
        pEl.style.textIndent = `${(fontPx * 1.48).toFixed(2)}px`;
        return lh;
      };

      let bestFont = minFont;
      let bestLh = applyCandidate(maxFont);
      if (pEl.scrollHeight <= stageH + 1) {
        bestFont = maxFont;
      } else {
        let lo = minFont;
        let hi = maxFont;
        for (let iter = 0; iter < 8; iter += 1) {
          const mid = (lo + hi) * 0.5;
          applyCandidate(mid);
          if (pEl.scrollHeight <= stageH + 1) {
            bestFont = mid;
            lo = mid;
          } else {
            hi = mid;
          }
        }
        bestLh = applyCandidate(bestFont);
      }

      const finalScrollH = pEl.scrollHeight;
      const overflows = finalScrollH - stageH > 2;
      const scrollable = interactive && overflows;
      const clampLines =
        !interactive && overflows
          ? Math.max(2, Math.floor((stageH + 2) / (bestFont * bestLh)))
          : null;
      const compactCenter = !overflows && finalScrollH <= stageH * 0.58;

      if (clampLines !== null) {
        pEl.style.display = '-webkit-box';
        pEl.style.webkitBoxOrient = 'vertical';
        pEl.style.webkitLineClamp = String(clampLines);
        pEl.style.overflow = 'hidden';
      }

      setFitState((prev) => {
        if (
          Math.abs(prev.fontPx - bestFont) < 0.12 &&
          Math.abs(prev.lineHeight - bestLh) < 0.01 &&
          prev.scrollable === scrollable &&
          prev.clampLines === clampLines &&
          prev.compactCenter === compactCenter
        ) {
          return prev;
        }
        return {
          fontPx: bestFont,
          lineHeight: bestLh,
          scrollable,
          clampLines,
          compactCenter,
        };
      });
    };

    computeFit();
    const ro = new ResizeObserver(computeFit);
    ro.observe(stageEl);
    if (cardEl) ro.observe(cardEl);
    return () => ro.disconnect();
  }, [content, chapter, page, interactive, isFullscreen, windowMetrics]);

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEdit && card.id) {
      onEdit(card.id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete && card.id) {
      onDelete(card.id);
    }
  };

  const handleNavigateBook = (e: React.MouseEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    router.push(`/card/library/detail?bookId=${book.id}`);
  };

  const pageLabel = page ? `${t('card.pagePrefix')}${page}${t('card.pageSuffix')}` : null;
  const hasLocation = Boolean(chapter || pageLabel);
  const cleanIsbn =
    book.isbn && book.isbn !== 'N/A' && book.isbn !== 'Unknown'
      ? book.isbn.trim()
      : null;
  const authorText = `${book.author}${t('card.authorSuffix')}`;
  const translatorText = book.translator
    ? `${book.translator}${t('card.translatorSuffix')}`
    : null;

  const iconPx = Math.max(8, fitState.fontPx * 1.06);

  const cardBody = (
    <div
      ref={cardContainerRef}
      style={{ containerType: 'inline-size' }}
      className={`${fillContainer
        ? 'w-full h-full aspect-[3/4]'
        : `w-[min(80vw,340px,51dvh)] sm:w-[min(64vw,384px,52.5dvh)] md:w-[min(52vw,410px,54dvh)] aspect-[3/4] mx-auto ${interactive && onClick ? 'hover:scale-[1.01]' : ''}`
        } select-none transition-transform duration-300 ${interactive && onClick ? 'cursor-pointer' : ''
        }`}
    >
      <div
        data-quote-card-body={isActive ? 'active' : 'side'}
        onClick={interactive ? onClick : undefined}
        style={
          {
            backgroundColor: palette.cardBg,
            color: palette.inkPrimary,
            boxShadow: fillContainer
              ? `inset 0 0 0 1px ${palette.isLightStock ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'}`
              : `0 28px 60px -12px rgba(0, 0, 0, 0.72), inset 0 0 0 1px ${palette.isLightStock ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'
              }`,
            '--card-scroll-thumb': palette.studioInkMuted,
          } as React.CSSProperties
        }
        className={`relative isolate w-full h-full flex flex-col p-[3.6cqw] ${rounded ? 'rounded-[6.2cqw]' : 'rounded-none'
          } overflow-hidden transition-[background-color,color,border-radius] duration-300`}
      >
        {/* Fine archival cotton paper tooth on outer cardstock only */}
        {paperTextureUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] rounded-[inherit]"
            style={{
              backgroundImage: `url(${paperTextureUrl})`,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
              opacity: palette.isLightStock ? 0.9 : 0.85,
            }}
          />
        )}

        {/* Top: Smooth Sunlit Studio Print Window Holding the Quote Body (zero texture overlay) */}
        <div
          style={{
            background: `radial-gradient(ellipse 95% 85% at 28% 18%, ${palette.studioBg} 0%, ${palette.studioBgDeep} 100%)`,
            boxShadow: palette.isLightStock
              ? 'inset 0 1px 3px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.6)'
              : 'inset 0 1px 3px rgba(0,0,0,0.28), 0 1px 0 rgba(255,255,255,0.08)',
            paddingLeft: `${windowMetrics.winPadXCqw.toFixed(2)}cqw`,
            paddingRight: `${windowMetrics.winPadXCqw.toFixed(2)}cqw`,
            paddingTop: `${windowMetrics.winPadYCqw.toFixed(2)}cqw`,
            paddingBottom: `${windowMetrics.winPadYCqw.toFixed(2)}cqw`,
          }}
          className="relative z-10 w-full flex-1 min-h-0 rounded-[4.2cqw] overflow-hidden flex flex-col"
        >
          {/* Soft angled studio daylight sheen (clean & delicate, zero cover texture bleed) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-12 -rotate-[26deg] blur-[16px]"
            style={{
              background: palette.isDarkStudio
                ? 'linear-gradient(180deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.06) 24%, rgba(0,0,0,0.12) 30%, rgba(0,0,0,0.15) 42%, rgba(255,255,255,0.06) 48%, rgba(255,255,255,0.03) 72%, rgba(0,0,0,0.18) 80%, rgba(0,0,0,0.22) 100%)'
                : 'linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.34) 26%, rgba(24,20,16,0.035) 32%, rgba(24,20,16,0.045) 42%, rgba(255,255,255,0.36) 48%, rgba(255,255,255,0.18) 74%, rgba(24,20,16,0.04) 82%, rgba(24,20,16,0.06) 100%)',
            }}
          />

          {/* Soft edge depth vignette & crisp debossed inner rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: palette.isDarkStudio
                ? 'radial-gradient(ellipse 90% 86% at 46% 42%, transparent 45%, rgba(12,10,8,0.16) 100%)'
                : 'radial-gradient(ellipse 92% 88% at 46% 42%, transparent 55%, rgba(12,10,8,0.05) 100%)',
              boxShadow: palette.isDarkStudio
                ? 'inset 0 0 0 1px rgba(255,255,255,0.08)'
                : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
            }}
          />

          {/* Adaptive Editorial Quote Stage Inside the Smooth Print Window */}
          <div
            ref={textStageRef}
            className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div
              ref={scrollContainerRef}
              data-no-pull={fitState.scrollable ? '' : undefined}
              className={`relative w-full min-h-0 my-auto ${fitState.scrollable
                ? 'max-h-full pr-1 overflow-y-auto overflow-x-hidden touch-pan-y overscroll-y-contain editorial-card-scrollbar'
                : 'overflow-hidden'
                }`}
            >
              <div
                className={`relative ${fitState.compactCenter ? 'w-fit max-w-full mx-auto' : 'w-full'
                  }`}
              >
                <span
                  aria-hidden="true"
                  style={{
                    top: `${Math.max(1, fitState.fontPx * 0.16).toFixed(1)}px`,
                    width: `${(iconPx * 1.2).toFixed(1)}px`,
                    height: `${(iconPx * 1.2).toFixed(1)}px`,
                  }}
                  className="pointer-events-none absolute left-0 flex items-start justify-start"
                >
                  <Quote
                    fill="currentColor"
                    strokeWidth={0}
                    style={{
                      color: palette.studioInkMuted,
                      width: `${iconPx.toFixed(1)}px`,
                      height: `${iconPx.toFixed(1)}px`,
                    }}
                    className="rotate-180 opacity-75 transition-colors duration-300"
                  />
                </span>
                <p
                  ref={paragraphRef}
                  style={{
                    color: palette.studioInk,
                    fontSize: `${fitState.fontPx.toFixed(2)}px`,
                    lineHeight: fitState.lineHeight,
                    textIndent: `${(fitState.fontPx * 1.48).toFixed(2)}px`,
                    ...(fitState.clampLines !== null
                      ? {
                          display: '-webkit-box',
                          WebkitBoxOrient: 'vertical',
                          WebkitLineClamp: fitState.clampLines,
                          overflow: 'hidden',
                        }
                      : {}),
                  }}
                  className="tracking-[0.022em] font-body break-words whitespace-pre-wrap"
                >
                  {content}
                </p>
              </div>
            </div>
          </div>

          {hasLocation && (
            <div
              style={{ color: palette.studioInkMuted }}
              className="relative z-10 mt-[2.2cqw] flex items-center justify-end gap-[1.2cqw] text-[3cqw] tracking-[0.05em] shrink-0 min-w-0 truncate"
            >
              {chapter && <span className="truncate">{chapter}</span>}
              {chapter && pageLabel && <span className="opacity-50">·</span>}
              {pageLabel && <span className="shrink-0">{pageLabel}</span>}
            </div>
          )}
        </div>

        {/* Bottom: Flat Book Cover & Unified Metadata on the Textured Archival Cardstock */}
        <div
          onClick={handleNavigateBook}
          className={`relative z-10 shrink-0 h-[35cqw] w-full pt-[3cqw] pb-[0.4cqw] px-[1.2cqw] grid grid-cols-2 items-center gap-[3.2cqw] ${interactive ? 'cursor-pointer' : ''
            }`}
        >
          {/* Left 50%: Clean Flat Book Cover */}
          <div className="w-full h-full min-h-0 flex items-center justify-center">
            <div className="relative h-[94%] max-h-full aspect-[7/10] max-w-[78%] flex items-center justify-center">
              <BookCover
                src={book.cover}
                alt={book.title}
                author={book.author}
                flat
                roundedClassName="rounded-[1.6cqw]"
                className="w-full h-full"
              />
            </div>
          </div>

          {/* Right 50%: Unified Editorial Metadata Block (Title, Author, Translator, Publisher, ISBN) */}
          <div className="w-full min-w-0 flex flex-col justify-center items-center text-center">
            <div className="w-full min-w-0">
              <h3
                style={{ color: palette.inkPrimary }}
                className="text-[4.8cqw] font-bold leading-[1.2] font-title tracking-[-0.02em] line-clamp-2"
              >
                {book.title}
              </h3>

              <div
                style={{ color: palette.inkSecondary }}
                className="mt-[1.1cqw] flex flex-col items-center gap-[0.3cqw] text-[3.25cqw] font-medium leading-[1.32] tracking-[0.01em]"
              >
                <p className="w-full line-clamp-1">{authorText}</p>
                {translatorText && (
                  <p className="w-full line-clamp-1">{translatorText}</p>
                )}
              </div>
            </div>

            {(book.publisher || cleanIsbn) && (
              <div
                style={{ color: palette.inkMuted }}
                className="mt-[1.6cqw] w-full flex flex-col items-center gap-[0.3cqw] min-w-0"
              >
                {book.publisher && (
                  <p className="w-full text-[2.9cqw] leading-[1.3] line-clamp-1">
                    {book.publisher}
                  </p>
                )}
                {cleanIsbn && (
                  <p className="w-full font-mono tabular-nums text-[2.65cqw] tracking-[0.03em] truncate">
                    ISBN {cleanIsbn}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <style jsx global>{`
          .editorial-card-scrollbar::-webkit-scrollbar {
            width: 3.5px;
          }
          .editorial-card-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }
          .editorial-card-scrollbar::-webkit-scrollbar-thumb {
            background: var(--card-scroll-thumb, rgba(128, 128, 128, 0.35));
            border-radius: 10px;
          }
        `}</style>
      </div>
    </div>
  );

  if (!isActive || !interactive) {
    return cardBody;
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger className={fillContainer ? 'block w-full h-full' : undefined}>
        {cardBody}
      </ContextMenuTrigger>
        <ContextMenuContent style={{ zIndex: 118 }} className="w-48">
          <ContextMenuItem
            onClick={(e) => {
              e.stopPropagation();
              void copyQuote(
                card.id,
                formatQuoteForCopy(content, book, locale, { chapter, page }),
              );
            }}
            className="gap-2"
          >
            <Copy className="w-4 h-4" />
            {t('card.copyQuote')}
          </ContextMenuItem>
          {onExport && (
            <ContextMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onExport(card);
              }}
              className="gap-2"
            >
              <Download className="w-4 h-4" />
              {t('card.exportCard')}
            </ContextMenuItem>
          )}
          {onEdit && (
            <ContextMenuItem onClick={handleEdit} className="gap-2">
              <Edit3 className="w-4 h-4" />
              {t('common.edit')}
            </ContextMenuItem>
          )}
          {onDelete && <ContextMenuSeparator />}
          {onDelete && (
            <ContextMenuItem onClick={handleDelete} className="gap-2 text-red-500 focus:text-red-500">
              <Trash2 className="w-4 h-4" />
              {t('common.delete')}
            </ContextMenuItem>
          )}
        </ContextMenuContent>
    </ContextMenu>
  );
}
