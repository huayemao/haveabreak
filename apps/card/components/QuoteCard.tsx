'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QuoteWithBook } from '@haveabreak/card/types';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import { getMatteWallTextureUrl } from '@haveabreak/card/utils/wallTexture';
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
  const locale = useLocale();
  const { copyQuote } = useCopyQuote({
    copied: t('common.copied'),
    copyFailed: t('common.copyFailed'),
  });
  const palette = useVibrantCoverPalette(book.cover, `${book.id}-${book.title}`);
  const isIlluminated = isActive && isLampOn;
  const wallTextureUrl = useMemo(
    () => (typeof window !== 'undefined' ? getMatteWallTextureUrl() : ''),
    [],
  );

  const textStageRef = useRef<HTMLDivElement | null>(null);
  const fullscreenScrollRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [clampLines, setClampLines] = useState(4);
  const [isBodyScrollable, setIsBodyScrollable] = useState(false);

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

  const cardBody = (
    <div
      data-quote-card-body={isActive ? 'active' : 'side'}
      onClick={onClick}
      style={{
        background: `linear-gradient(180deg, ${palette.wallShadow} 0%, ${palette.wallDeep} 100%)`,
      }}
      className={`${fillContainer
          ? 'w-full h-full'
          : `w-full max-w-lg md:max-w-xl lg:max-w-2xl mx-auto shadow-[0_28px_60px_-12px_rgba(0,0,0,0.72)] ${isFullscreen
            ? 'h-full min-h-0 max-h-[68vh] md:max-h-[72vh]'
            : 'max-h-[56vh] md:max-h-[60vh]'
          } ${onClick ? 'hover:scale-[1.015]' : ''}`
        } relative isolate flex flex-col p-5 sm:p-8 md:p-9 rounded-[28px] sm:rounded-[32px] text-white overflow-hidden select-none transition-[background,transform] duration-500 ${onClick ? 'cursor-pointer' : ''
        }`}
    >
      {/* Matte Gallery Wall Diffuse Scattering & Mineral Plaster Texture:
          - ZERO central conic crease (which previously caused a brushed-metal cylinder glint!)
          - Flat-topped cone mask + broadblurred Lambertian diffuse pool
          - Top-lit mineral wall plaster micro-grain revealed where the spotlight hits */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none overflow-hidden rounded-[inherit]"
      >
        {/* Base subtle mineral plaster grain across the entire matte wall */}
        {wallTextureUrl && (
          <div
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage: `url(${wallTextureUrl})`,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
            }}
          />
        )}

        {/* Lambertian Diffuse Spotlight Zone (fades out when lamp is off; gentle spill on side cards) */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${isIlluminated
              ? 'opacity-100'
              : isLampOn && !isActive
                ? 'opacity-40'
                : 'opacity-0'
            }`}
        >
          {/* Outer cone mask wrapper (separate from inner blur so CSS blur never eats mask opacity!) */}
          <div
            className="absolute inset-0"
            style={{
              WebkitMaskImage:
                'conic-gradient(from 0deg at 50% -26%, transparent 0deg, transparent 122deg, rgba(0,0,0,0.5) 136deg, #000 148deg, #000 212deg, rgba(0,0,0,0.5) 224deg, transparent 238deg, transparent 360deg)',
              maskImage:
                'conic-gradient(from 0deg at 50% -26%, transparent 0deg, transparent 122deg, rgba(0,0,0,0.5) 136deg, #000 148deg, #000 212deg, rgba(0,0,0,0.5) 224deg, transparent 238deg, transparent 360deg)',
            }}
          >
            <div
              className="absolute -inset-6 blur-xl"
              style={{
                background: `radial-gradient(ellipse 92% 84% at 50% 50%, ${palette.wallCore} 0%, ${palette.wallCore} 34%, ${palette.wallLit} 68%, ${palette.wallConeEdge} 92%, transparent 100%)`,
              }}
            />
          </div>

          {/* Soft powdery diffuse pool centered behind the quote paragraph */}
          <div
            className="absolute -inset-4 blur-lg"
            style={{
              background: `radial-gradient(ellipse 74% 58% at 50% 56%, ${palette.wallHotspot} 0%, ${palette.wallHotspot} 26%, ${palette.wallPool} 62%, transparent 92%)`,
            }}
          />

          {/* Raking spotlight reveals fine chalk-matte wall plaster tooth inside the lit pool */}
          {wallTextureUrl && (
            <div
              className="absolute inset-0 opacity-75"
              style={{
                backgroundImage: `url(${wallTextureUrl})`,
                backgroundRepeat: 'repeat',
                backgroundSize: '128px 128px',
                WebkitMaskImage:
                  'radial-gradient(ellipse 82% 72% at 50% 54%, #000 0%, rgba(0,0,0,0.6) 58%, transparent 94%)',
                maskImage:
                  'radial-gradient(ellipse 82% 72% at 50% 54%, #000 0%, rgba(0,0,0,0.6) 58%, transparent 94%)',
              }}
            />
          )}
        </div>

        {/* Soft matte edge definition (zero black vignette!) */}
        <div className="absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.08]" />
      </div>

      {/* Book Info Header (sits in the narrower upper neck of the beam) */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          router.push(`/card/library/detail?bookId=${book.id}`);
        }}
        className={`relative z-10 flex items-center gap-4 pb-3.5 mb-3.5 cursor-pointer group shrink-0 transition-opacity duration-500 ${isIlluminated ? 'opacity-95' : isLampOn && !isActive ? 'opacity-75' : 'opacity-58'
          }`}
      >
        <BookCover
          src={book.cover}
          alt={book.title}
          className={`w-15 h-22 sm:w-[74px] sm:h-[104px] flex-shrink-0 transition-all duration-500 group-hover:-translate-y-0.5 group-hover:scale-[1.03] ${isIlluminated ? 'brightness-100' : 'brightness-[0.82]'
            }`}
        />

        <div className="flex flex-col justify-center min-w-0 flex-1">
          <h3 className="text-lg sm:text-xl font-bold text-white/92 leading-snug mb-1 font-title tracking-wide group-hover:text-white transition-colors line-clamp-2">
            {book.title}
          </h3>
          <p className="text-xs sm:text-sm text-white/68 font-normal truncate">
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
                className="text-[10px] px-2.5 py-0.5 rounded-md border border-white/12 font-semibold tracking-wider truncate max-w-full"
              >
                {book.publisher}
              </span>
            </div>
          )}
        </div>

        {/* Matte subtle divider fading into the shadowed left & right edges */}
        <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-white/[0.02] via-white/12 to-white/[0.02]" />
      </div>

      {/* Quote Body: Matte Silkscreened Wall Typography */}
      <div
        className={`relative z-10 flex-1 flex flex-col overflow-hidden min-h-0 transition-opacity duration-500 ${isIlluminated ? 'opacity-100' : isLampOn && !isActive ? 'opacity-72' : 'opacity-52'
          }`}
      >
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
          className={`relative flex-1 min-h-0 flex overflow-hidden ${isFullscreen ? 'flex-col' : 'items-center'
            }`}
        >
          {isFullscreen ? (
            <div
              ref={fullscreenScrollRef}
              className={`relative w-full min-h-0 my-auto pr-1 ${isBodyScrollable
                  ? 'overflow-y-auto overflow-x-hidden touch-pan-y overscroll-y-contain custom-scrollbar'
                  : 'overflow-hidden'
                }`}
            >
              <span className="absolute top-0.5 left-0 w-7 h-6 sm:w-8 sm:h-7 pointer-events-none">
                <Quote
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ color: palette.accentSoft }}
                  className="text-white/80 rotate-180 w-5 h-5 sm:w-6 sm:h-6 transition-colors duration-500"
                />
              </span>
              <p
                style={{
                  textShadow: '0 1px 1px rgba(0, 0, 0, 0.14)',
                }}
                className="text-base sm:text-[19px] text-[#F3F4EF] leading-[1.8] tracking-[0.015em] font-body indent-7 sm:indent-9 break-words"
              >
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
                  className="text-white/80 rotate-180 w-4 h-4 sm:w-5 sm:h-5 transition-colors duration-500"
                />
              </span>
              <p
                ref={paragraphRef}
                style={{
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: clampLines,
                  overflow: 'hidden',
                  textShadow: '0 1px 1px rgba(0, 0, 0, 0.14)',
                }}
                className="text-[15px] sm:text-[18px] text-[#F3F4EF] leading-[1.75] tracking-[0.015em] font-body indent-6 sm:indent-8 break-words"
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
