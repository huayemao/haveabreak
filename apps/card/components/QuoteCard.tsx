'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Edit3, Trash2, Quote, Copy } from 'lucide-react';
import { formatQuoteForCopy, useCopyQuote } from '@haveabreak/card/utils/copyQuote';
import BookCover from './BookCover';

interface QuoteCardProps {
  card: QuoteWithBook;
  isActive?: boolean;
  isLampOn?: boolean;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  isFullscreen?: boolean;
  fillContainer?: boolean;
  onClick?: () => void;
}

export default function QuoteCard({
  card,
  isActive = true,
  onEdit,
  onDelete,
  isFullscreen = false,
  fillContainer = false,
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

  const textStageRef = useRef<HTMLDivElement | null>(null);
  const fullscreenScrollRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [clampLines, setClampLines] = useState(4);
  const [isBodyScrollable, setIsBodyScrollable] = useState(false);

  // Dynamically calculate exact whole lines that fit in feed mode so overflowing quotes
  // display a clean ellipsis without half-sliced lines.
  useEffect(() => {
    if (isFullscreen) return;
    const stageEl = textStageRef.current;
    const pEl = paragraphRef.current;
    if (!stageEl || !pEl) return;

    const updateClamp = () => {
      const availableH = stageEl.clientHeight;
      if (availableH <= 0) return;
      const computed = window.getComputedStyle(pEl);
      const lineH = parseFloat(computed.lineHeight) || 26;
      const fittingLines = Math.max(2, Math.floor(availableH / lineH));
      setClampLines((prev) => (prev !== fittingLines ? fittingLines : prev));
    };

    updateClamp();
    const ro = new ResizeObserver(updateClamp);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [isFullscreen, chapter, page]);

  // In fullscreen/detail mode, only enable vertical overflow scrolling when the quote
  // genuinely exceeds the card body height so mobile horizontal swipes aren't hijacked.
  useEffect(() => {
    if (!isFullscreen) return;
    const scrollEl = fullscreenScrollRef.current;
    const stageEl = textStageRef.current;
    if (!scrollEl) return;

    const updateScrollable = () => {
      const scrollable = scrollEl.scrollHeight - scrollEl.clientHeight > 2;
      setIsBodyScrollable((prev) => (prev !== scrollable ? scrollable : prev));
    };

    updateScrollable();
    const ro = new ResizeObserver(updateScrollable);
    ro.observe(scrollEl);
    if (stageEl) ro.observe(stageEl);
    return () => ro.disconnect();
  }, [isFullscreen, content, chapter, page]);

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

  const cardBody = (
    <div
      data-quote-card-body={isActive ? 'active' : 'side'}
      onClick={onClick}
      style={
        {
          backgroundColor: palette.cardBg,
          color: palette.inkPrimary,
          boxShadow: fillContainer
            ? `inset 0 0 0 1px ${palette.isLightStock ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'}`
            : `0 28px 60px -12px rgba(0, 0, 0, 0.72), inset 0 0 0 1px ${palette.isLightStock ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'
            }`,
          '--card-scroll-thumb': palette.ruleStrong,
        } as React.CSSProperties
      }
      className={`${fillContainer
        ? 'w-full h-full'
        : `w-full max-w-[316px] sm:max-w-[348px] md:max-w-[368px] mx-auto ${isFullscreen
          ? 'h-full min-h-0 max-h-[68dvh] md:max-h-[72dvh]'
          : 'max-h-[60dvh] md:max-h-[64dvh]'
        } ${onClick ? 'hover:scale-[1.01]' : ''}`
        } relative isolate flex flex-col p-3.5 sm:p-4 md:p-4.5 rounded-[22px] sm:rounded-[26px] overflow-hidden select-none transition-[background-color,color,transform] duration-300 ${onClick ? 'cursor-pointer' : ''
        }`}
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

      {/* Top: 1:1 Smooth Sunlit Studio Print Window Holding the Quote Body (zero texture overlay) */}
      <div
        style={{
          background: `radial-gradient(ellipse 95% 85% at 28% 18%, ${palette.studioBg} 0%, ${palette.studioBgDeep} 100%)`,
          boxShadow: palette.isLightStock
            ? 'inset 0 1px 3px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.6)'
            : 'inset 0 1px 3px rgba(0,0,0,0.28), 0 1px 0 rgba(255,255,255,0.08)',
        }}
        className="relative z-10 w-full aspect-square shrink-0 rounded-[14px] sm:rounded-[16px] overflow-hidden flex flex-col px-5 py-4 sm:px-6 sm:py-5"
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

        {/* Editorial Quote Stage Inside the Smooth Print Window */}
        <div
          ref={textStageRef}
          className={`relative z-10 flex-1 min-h-0 flex overflow-hidden ${isFullscreen ? 'flex-col' : 'items-center'
            }`}
        >
          {isFullscreen ? (
            <div
              ref={fullscreenScrollRef}
              className={`relative w-full min-h-0 my-auto pr-1 ${isBodyScrollable
                ? 'overflow-y-auto overflow-x-hidden touch-pan-y overscroll-y-contain editorial-card-scrollbar'
                : 'overflow-hidden'
                }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-0 w-6 h-6 sm:w-7 sm:h-7"
              >
                <Quote
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ color: palette.studioInkMuted }}
                  className="rotate-180 w-4 h-4 sm:w-5 sm:h-5 opacity-75 transition-colors duration-300"
                />
              </span>
              <p
                style={{ color: palette.studioInk }}
                className="text-[15px] sm:text-[17.5px] leading-[1.88] tracking-[0.022em] font-body indent-6 sm:indent-7 break-words"
              >
                {content}
              </p>
            </div>
          ) : (
            <div className="relative w-full">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-0 w-5 h-5 sm:w-6 sm:h-6"
              >
                <Quote
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ color: palette.studioInkMuted }}
                  className="rotate-180 w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 transition-colors duration-300"
                />
              </span>
              <p
                ref={paragraphRef}
                style={{
                  color: palette.studioInk,
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: clampLines,
                  overflow: 'hidden',
                }}
                className="text-[14px] sm:text-[15.5px] leading-[1.88] tracking-[0.022em] font-body indent-5 sm:indent-6 break-words"
              >
                {content}
              </p>
            </div>
          )}
        </div>

        {hasLocation && (
          <div
            style={{ color: palette.studioInkMuted }}
            className="relative z-10 mt-2.5 flex items-center justify-end gap-1.5 text-[10px] sm:text-[11px] tracking-[0.05em] shrink-0 min-w-0 truncate"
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
        className="relative z-10 flex-1 min-h-0 w-full pt-3 pb-1 px-1.5 sm:pt-3.5 sm:pb-1.5 sm:px-2 grid grid-cols-2 items-center gap-3 sm:gap-4 cursor-pointer"
      >
        {/* Left 50%: Clean Flat Book Cover */}
        <div className="w-full h-full min-h-0 flex items-center justify-center">
          <div className="relative w-[65%] sm:w-[68%] max-w-[150px] max-h-full aspect-[7/10] flex items-center justify-center">
            <BookCover
              src={book.cover}
              alt={book.title}
              author={book.author}
              flat
              roundedClassName="rounded-[5px] sm:rounded-[6px]"
              className="w-full h-full"
            />
          </div>
        </div>

        {/* Right 50%: Unified Editorial Metadata Block (Title, Author, Translator, Publisher, ISBN) */}
        <div className="w-full min-w-0 flex flex-col justify-center items-center text-center py-0.5">
          <div className="w-full min-w-0">
            <h3
              style={{ color: palette.inkPrimary }}
              className={`${isFullscreen
                ? 'text-[17px] sm:text-[20px]'
                : 'text-[16px] sm:text-[18px]'
                } font-bold leading-[1.2] font-title tracking-[-0.02em] line-clamp-2`}
            >
              {book.title}
            </h3>

            <div
              style={{ color: palette.inkSecondary }}
              className="mt-1 sm:mt-1.5 flex flex-col items-center gap-0.5 text-[11px] sm:text-[12px] font-medium leading-[1.35] tracking-[0.01em]"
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
              className="mt-2 sm:mt-2.5 w-full flex flex-col items-center gap-0.5 min-w-0"
            >
              {book.publisher && (
                <p className="w-full text-[10px] sm:text-[10.5px] leading-[1.35] line-clamp-1">
                  {book.publisher}
                </p>
              )}
              {cleanIsbn && (
                <p className="w-full font-mono tabular-nums text-[9px] sm:text-[9.5px] tracking-[0.03em] truncate">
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
  );

  if (!isActive) {
    return cardBody;
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger className={fillContainer ? 'block w-full h-full' : undefined}>
        {cardBody}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        <ContextMenuItem
          onClick={(e) => {
            e.stopPropagation();
            void copyQuote(card.id, formatQuoteForCopy(content, book, locale));
          }}
          className="gap-2"
        >
          <Copy className="w-4 h-4" />
          {t('card.copyQuote')}
        </ContextMenuItem>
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
