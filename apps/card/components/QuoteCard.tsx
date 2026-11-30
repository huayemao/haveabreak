'use client';

import React, { useEffect, useRef, useState } from 'react';
import { QuoteWithBook } from '@haveabreak/card/types';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import { useRouter } from '@/i18n/routing';
import { useTranslations } from 'next-intl';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@haveabreak/ui/components/ui/context-menu';
import { Edit3, Trash2, Quote } from 'lucide-react';
import QuoteMetadata from './QuoteMetadata';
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
  isLampOn = true,
  onEdit,
  onDelete,
  isFullscreen = false,
  fillContainer = false,
  onClick,
}: QuoteCardProps) {
  const { content, book, chapter, page } = card;
  const router = useRouter();
  const t = useTranslations();

  const palette = useVibrantCoverPalette(book.cover, `${book.id}-${book.title}`);
  const isIlluminated = isActive && isLampOn;

  const textStageRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [clampLines, setClampLines] = useState(4);

  // Dynamically calculate the exact number of whole lines that fit in the card body
  // so overflowing quotes ALWAYS display a clean "..." ellipsis without half-sliced lines.
  useEffect(() => {
    if (isFullscreen) return;
    const stageEl = textStageRef.current;
    const pEl = paragraphRef.current;
    if (!stageEl || !pEl) return;

    const updateClamp = () => {
      const availableH = stageEl.clientHeight;
      if (availableH <= 0) return;
      const computed = window.getComputedStyle(pEl);
      const lineH = parseFloat(computed.lineHeight) || 28;
      const fittingLines = Math.max(2, Math.floor(availableH / lineH));
      setClampLines((prev) => (prev !== fittingLines ? fittingLines : prev));
    };

    updateClamp();
    const ro = new ResizeObserver(updateClamp);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, [isFullscreen, chapter, page]);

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

  const cardBody = (
    <div
      onClick={onClick}
      style={{
        background: `linear-gradient(180deg, ${palette.highlight} 0%, ${palette.primary} 48%, ${palette.secondary} 100%)`,
      }}
      className={`${
        fillContainer
          ? 'w-full h-full'
          : `w-full max-w-lg md:max-w-xl lg:max-w-2xl mx-auto shadow-[0_28px_60px_-12px_rgba(0,0,0,0.65)] ${
              isFullscreen
                ? 'h-full min-h-0 max-h-[68vh] md:max-h-[72vh]'
                : 'max-h-[56vh] md:max-h-[60vh]'
            } ${onClick ? 'hover:scale-[1.015]' : ''}`
      } ${
        isIlluminated ? 'brightness-100 saturate-100' : 'brightness-[0.70] saturate-[0.88]'
      } relative isolate flex flex-col p-5 sm:p-8 md:p-9 rounded-[28px] sm:rounded-[32px] text-white overflow-hidden select-none transition-[background,filter,transform] duration-500 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {/* Top Crown Illumination Where the Museum Daylight-Ivory Beam Hits the Card */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none overflow-hidden"
      >
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isIlluminated ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 88% 54% at 50% -12%, rgba(255, 255, 255, 0.26) 0%, rgba(248, 250, 255, 0.08) 46%, rgba(255, 255, 255, 0) 78%)',
          }}
        />
        <div
          className={`absolute top-0 left-[8%] right-[8%] h-px bg-gradient-to-r from-transparent via-white/60 to-transparent transition-opacity duration-500 ${
            isIlluminated ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div className="absolute inset-0 rounded-[28px] sm:rounded-[32px] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]" />
      </div>

      {/* Book Info Header */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          router.push(`/card/library/detail?bookId=${book.id}`);
        }}
        className="relative z-10 flex items-center gap-4 pb-3.5 mb-3.5 border-b border-white/14 cursor-pointer group shrink-0"
      >
        <BookCover
          src={book.cover}
          alt={book.title}
          className="w-15 h-22 sm:w-[74px] sm:h-[104px] flex-shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-[1.03]"
        />

        <div className="flex flex-col justify-center min-w-0 flex-1">
          <h3 className="text-lg sm:text-xl font-bold text-white leading-snug mb-1 font-title tracking-wide group-hover:opacity-90 transition-opacity line-clamp-2">
            {book.title}
          </h3>
          <p className="text-xs sm:text-sm text-white/75 font-normal truncate">
            {book.author}
            {t('card.authorSuffix')}
            {book.translator
              ? `${t('card.translatorPrefix')}${book.translator}${t('card.translatorSuffix')}`
              : ''}
          </p>
          {book.publisher && (
            <div className="mt-2 flex">
              <span
                style={{
                  backgroundColor: palette.badgeBg,
                  color: palette.badgeText,
                }}
                className="text-[10px] px-2.5 py-0.5 rounded-md bg-white/20 text-white/95 border border-white/20 backdrop-blur-xs font-semibold tracking-wider truncate max-w-full"
              >
                {book.publisher}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Quote Body with Dynamic Exact-Fit Multi-Line Ellipsis */}
      <div className="relative z-10 flex-1 flex flex-col overflow-hidden min-h-0">
        {(chapter || page) && (
          <QuoteMetadata
            chapter={chapter}
            page={page}
            variant="spotlight"
            accentColor={palette.accentSoft}
            className="mb-2.5 shrink-0"
          />
        )}

        <div
          ref={textStageRef}
          className="relative flex-1 min-h-0 flex items-center overflow-hidden"
        >
          {isFullscreen ? (
            <div className="relative w-full max-h-full overflow-y-auto custom-scrollbar pr-1">
              <span className="absolute top-1 left-0 w-7 h-7 sm:w-8 sm:h-8 pointer-events-none">
                <Quote
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ color: palette.accentSoft }}
                  className="text-white/75 rotate-180 w-5 h-5 sm:w-6 sm:h-6"
                />
              </span>
              <p className="text-base sm:text-[19px] text-white/95 leading-[1.8] tracking-[0.015em] font-body indent-7 sm:indent-9">
                {content}
              </p>
            </div>
          ) : (
            <div className="relative w-full">
              <span className="absolute top-1 left-0 w-6 h-6 sm:w-7 sm:h-7 pointer-events-none">
                <Quote
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ color: palette.accentSoft }}
                  className="text-white/75 rotate-180 w-4 h-4 sm:w-5 sm:h-5 transition-colors duration-500"
                />
              </span>
              <p
                ref={paragraphRef}
                style={{
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: clampLines,
                  overflow: 'hidden',
                }}
                className="text-[15px] sm:text-[18px] text-white/95 leading-[1.75] tracking-[0.015em] font-body indent-6 sm:indent-8 break-words"
              >
                {content}
              </p>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.28);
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
        {onEdit && (
          <ContextMenuItem onClick={handleEdit} className="gap-2">
            <Edit3 className="w-4 h-4" />
            {t('common.edit')}
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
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
