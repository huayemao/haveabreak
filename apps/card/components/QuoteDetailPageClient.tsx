'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { usePathname } from 'i18n/routing';
import { useCardStore, selectQuotesWithBooks } from '@haveabreak/card/store';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  LampCeiling,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
} from 'lucide-react';
import React, { useEffect, useState, useRef, useCallback, Suspense } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatQuoteForCopy, useCopyQuote } from '@haveabreak/card/utils/copyQuote';
import QuoteCard from './QuoteCard';
import VolumetricSpotlight, {
  LAMP_ON_STORAGE_KEY,
  LAMP_STORAGE_KEY,
  VINTAGE_LAMP_OPTIONS,
  VintageLampStyle,
} from './VolumetricSpotlight';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import { useSwipeNavigation } from '@haveabreak/utils/hooks/useSwipeNavigation';
import { useAutoPlay } from '@haveabreak/utils/hooks/useAutoPlay';
import { checkIsTauriMobile } from '@haveabreak/utils/lib/utils';

const slideVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 72 : -72,
    scale: 0.96,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -72 : 72,
    scale: 0.96,
  }),
};

function FullscreenQuoteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const quoteId = searchParams.get('quoteId') || '';
  const containerRef = useRef<HTMLDivElement>(null);
  const swipeStageRef = useRef<HTMLDivElement>(null);
  const scrubTrackRef = useRef<HTMLDivElement>(null);
  const isScrubbingRef = useRef(false);
  const { books, quotes, deleteQuote, settings } = useCardStore();
  const pathname = usePathname();
  const t = useTranslations();
  const locale = useLocale();
  const { copiedId, copyQuote } = useCopyQuote({
    copied: t('common.copied'),
    copyFailed: t('common.copyFailed'),
  });

  const quotesWithBooks = selectQuotesWithBooks(
    { books, quotes } as Parameters<typeof selectQuotesWithBooks>[0],
  );
  const initialQuote = quotesWithBooks.find((q) => q.id === quoteId);

  // Filter quotes by the same book
  const bookQuotes = initialQuote
    ? quotesWithBooks.filter((q) => q.book.id === initialQuote.book.id)
    : [];

  const initialIndex = bookQuotes.findIndex((q) => q.id === quoteId);
  const [currentIndex, setCurrentIndex] = useState(initialIndex !== -1 ? initialIndex : 0);
  const [direction, setDirection] = useState(1);
  const [isLampOn, setIsLampOn] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(LAMP_ON_STORAGE_KEY) !== 'false';
  });
  const [lampStyle, setLampStyle] = useState<VintageLampStyle>(() => {
    if (typeof window === 'undefined') return 'banker';
    const saved = window.localStorage.getItem(LAMP_STORAGE_KEY) as VintageLampStyle | null;
    if (saved && VINTAGE_LAMP_OPTIONS.some((o) => o.id === saved)) return saved;
    return 'banker';
  });
  const [showUI, setShowUI] = useState(true);

  const cycleLampStyle = () => {
    const idx = VINTAGE_LAMP_OPTIONS.findIndex((o) => o.id === lampStyle);
    const next = VINTAGE_LAMP_OPTIONS[(idx + 1) % VINTAGE_LAMP_OPTIONS.length].id;
    setLampStyle(next);
    setIsLampOn(true);
    try {
      window.localStorage.setItem(LAMP_STORAGE_KEY, next);
      window.localStorage.setItem(LAMP_ON_STORAGE_KEY, 'true');
    } catch { }
  };
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTauriMobile] = useState(() => checkIsTauriMobile());
  const uiTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isRouteActive = pathname.includes('/card/quotes/') && Boolean(quoteId);

  const goToIndex = useCallback(
    (targetIdx: number, explicitDir?: number) => {
      if (bookQuotes.length <= 1) return;
      const clamped = Math.max(0, Math.min(bookQuotes.length - 1, targetIdx));
      setCurrentIndex((prev) => {
        if (clamped === prev) return prev;
        setDirection(explicitDir ?? (clamped > prev ? 1 : -1));
        return clamped;
      });
    },
    [bookQuotes.length],
  );

  const handleNext = useCallback(() => {
    if (bookQuotes.length <= 1) return;
    setDirection(1);
    setCurrentIndex((prev) => (prev < bookQuotes.length - 1 ? prev + 1 : 0));
  }, [bookQuotes.length]);

  const handlePrev = useCallback(() => {
    if (bookQuotes.length <= 1) return;
    setDirection(-1);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : bookQuotes.length - 1));
  }, [bookQuotes.length]);

  const { isDragging, onDragStart, dragProps } = useSwipeNavigation({
    onNext: handleNext,
    onPrev: handlePrev,
    threshold: 55,
    axis: 'x',
  });

  const { isAutoPlaying, toggleAutoPlay } = useAutoPlay({
    onNext: handleNext,
    interval: settings.swipeInterval,
  });

  useEffect(() => {
    if (!isRouteActive) {
      document.body.style.overflow = '';
      return;
    }

    document.body.style.overflow = 'hidden';

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);

    // Auto-hide UI on inactivity
    const resetUITimer = () => {
      setShowUI(true);
      if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
      uiTimeoutRef.current = setTimeout(() => {
        if (!isDragging) setShowUI(false);
      }, 3000);
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setShowUI(true);
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setShowUI(true);
        handleNext();
      } else if (e.key === 'Escape' && !document.fullscreenElement) {
        router.back();
      }
    };

    window.addEventListener('mousemove', resetUITimer);
    window.addEventListener('touchstart', resetUITimer, { capture: true, passive: true });
    window.addEventListener('keydown', handleWindowKeyDown);
    resetUITimer();

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('mousemove', resetUITimer);
      window.removeEventListener('touchstart', resetUITimer, { capture: true });
      window.removeEventListener('keydown', handleWindowKeyDown);
      if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
    };
  }, [isDragging, isRouteActive, handlePrev, handleNext, router]);

  // Lock horizontal touch gestures in capture phase before browser scroll detection
  // can fire `pointercancel` on scrollable quote text bodies.
  useEffect(() => {
    const stageEl = swipeStageRef.current;
    if (!stageEl || !isRouteActive || bookQuotes.length <= 1) return;

    let startX = 0;
    let startY = 0;
    let lockedAxis: 'x' | 'y' | null = null;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        lockedAxis = null;
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lockedAxis = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (lockedAxis === null && dx * dx + dy * dy >= 16) {
        lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }

      if (lockedAxis === 'x' && e.cancelable) {
        e.preventDefault();
      }
    };

    const resetAxis = () => {
      lockedAxis = null;
    };

    stageEl.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    stageEl.addEventListener('touchmove', handleTouchMove, { capture: true, passive: false });
    stageEl.addEventListener('touchend', resetAxis, { capture: true, passive: true });
    stageEl.addEventListener('touchcancel', resetAxis, { capture: true, passive: true });

    return () => {
      stageEl.removeEventListener('touchstart', handleTouchStart, { capture: true });
      stageEl.removeEventListener('touchmove', handleTouchMove, { capture: true });
      stageEl.removeEventListener('touchend', resetAxis, { capture: true });
      stageEl.removeEventListener('touchcancel', resetAxis, { capture: true });
    };
  }, [isRouteActive, bookQuotes.length]);

  const scrubToClientX = useCallback(
    (clientX: number) => {
      const track = scrubTrackRef.current;
      if (!track || bookQuotes.length <= 1) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const targetIdx = Math.round(ratio * (bookQuotes.length - 1));
      goToIndex(targetIdx);
    },
    [bookQuotes.length, goToIndex],
  );

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setShowUI(true);
    scrubToClientX(e.clientX);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    scrubToClientX(e.clientX);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch { }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
    router.back();
  };

  const handleEditQuote = (quoteId: string) => {
    const quote = quotes.find(q => q.id === quoteId);
    if (quote) {
      router.push(`/card/add-quote?quoteId=${quote.id}`);
    }
  };

  const handleDeleteQuote = (quoteId: string) => {
    if (confirm('Are you sure you want to delete this quote?')) {
      deleteQuote(quoteId);
      if (bookQuotes.length <= 1) {
        handleClose();
      } else {
        handleNext();
      }
    }
  };

  const currentQuote = bookQuotes[currentIndex] ?? initialQuote;
  const activePalette = useVibrantCoverPalette(
    currentQuote ? currentQuote.book.cover : undefined,
    currentQuote ? `${currentQuote.book.id}-${currentQuote.book.title}` : 'default',
  );

  if (!isRouteActive) return null;

  if (!initialQuote || bookQuotes.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="card-theme-dark fixed inset-0 bg-bg-base flex items-center justify-center z-[100]"
      >
        <p className="text-fg-muted">Quote not found</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="card-theme-dark fixed inset-0 bg-bg-base text-fg-primary z-[100] flex flex-col touch-pan-y"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Single Vintage Pendant Lamp + Volumetric Daylight-Ivory Rays & Dust Motes */}
      <VolumetricSpotlight
        isOn={isLampOn}
        lampStyle={lampStyle}
        accentGlow={activePalette.stageGlow}
        trackKey={currentIndex}
        anchorRef={containerRef}
        anchorSelector='[data-quote-card-body="active"]'
        anchorGap={18}
      />

      {/* Header */}
      <motion.div
        animate={{ y: showUI ? 0 : -100, opacity: showUI ? 1 : 0 }}
        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
        className={`relative z-40 flex items-center justify-between px-6 sm:px-8 pt-6 pb-2 ${showUI ? '' : 'pointer-events-none'
          }`}
      >
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-accent uppercase tracking-[0.2em] mb-1">
            Book Collection
          </span>
          <h2 className="text-lg font-bold text-fg-primary line-clamp-1 max-w-[180px] sm:max-w-md">
            {currentQuote.book.title}
          </h2>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() =>
              void copyQuote(
                currentQuote.id,
                formatQuoteForCopy(currentQuote.content, currentQuote.book, locale),
              )
            }
            aria-label={t('card.copyQuote')}
            title={t('card.copyQuote')}
            className="w-10 h-10 rounded-full neumorphic-button flex items-center justify-center text-fg-primary cursor-pointer"
          >
            {copiedId === currentQuote.id ? (
              <Check className="w-4 h-4 text-accent" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={cycleLampStyle}
            onContextMenu={(e) => {
              e.preventDefault();
              setIsLampOn((v) => !v);
            }}
            className="w-10 h-10 rounded-full neumorphic-button flex items-center justify-center text-fg-primary cursor-pointer"
            title="Switch Vintage Lamp"
          >
            <LampCeiling className="w-4 h-4" />
          </button>
          <button
            onClick={() => toggleAutoPlay(isTauriMobile ? undefined : containerRef)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer ${isAutoPlaying
                ? 'bg-accent text-white shadow-extruded-sm'
                : 'neumorphic-button text-fg-primary'
              }`}
            title={isAutoPlaying ? 'Pause' : 'Auto Play'}
          >
            {isAutoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          {!isTauriMobile && (
            <button
              onClick={toggleFullscreen}
              className={`[.is-tauri-mobile_&]:hidden w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer ${isFullscreen
                  ? 'bg-accent text-white shadow-extruded-sm'
                  : 'neumorphic-button text-fg-primary'
                }`}
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={handleClose}
            className="w-10 h-10 rounded-full neumorphic-button flex items-center justify-center text-fg-primary cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </motion.div>

      {/* Content Area — Horizontal Swipe */}
      <div
        ref={swipeStageRef}
        className="flex-1 relative z-10 flex items-center justify-center p-4 sm:p-6 overflow-hidden"
      >
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={currentQuote.id}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            {...dragProps}
            onDragStart={() => {
              onDragStart();
              setShowUI(true);
            }}
            className="w-full max-w-2xl h-full flex items-center justify-center cursor-grab active:cursor-grabbing"
          >
            <div className="w-full h-full flex flex-col justify-center">
              <QuoteCard
                card={currentQuote}
                isActive={true}
                isLampOn={isLampOn}
                isFullscreen={true}
                onEdit={handleEditQuote}
                onDelete={handleDeleteQuote}
              />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer / Adaptive Compact Pagination & Scrubber Capsule */}
      <motion.div
        animate={{ y: showUI ? 0 : 100, opacity: showUI ? 1 : 0 }}
        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
        className={`relative z-40 pb-6 pt-2 px-4 sm:pb-8 flex justify-center ${showUI ? '' : 'pointer-events-none'
          }`}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 px-2.5 py-1.5 rounded-full bg-bg-base shadow-extruded-sm border border-white/[0.04] max-w-[min(90vw,360px)]">
          {bookQuotes.length > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous quote"
              className="w-7 h-7 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          {bookQuotes.length > 1 && bookQuotes.length <= 7 && (
            <div className="flex items-center gap-1.5 px-1">
              {bookQuotes.map((q, index) => {
                const active = index === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goToIndex(index)}
                    aria-label={`Go to quote ${index + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${active
                        ? 'w-5 bg-accent'
                        : 'w-1.5 bg-fg-muted/30 hover:bg-fg-muted/60'
                      }`}
                  />
                );
              })}
            </div>
          )}

          {bookQuotes.length > 7 && (
            <div
              ref={scrubTrackRef}
              role="slider"
              aria-label="Quote position"
              aria-valuemin={1}
              aria-valuemax={bookQuotes.length}
              aria-valuenow={currentIndex + 1}
              tabIndex={0}
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={handleScrubPointerUp}
              className="relative w-28 sm:w-36 h-6 flex items-center cursor-pointer touch-none select-none px-1"
            >
              <div className="relative w-full h-1.5 rounded-full bg-bg-base shadow-inset-sm overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-accent/85 transition-[width] duration-150"
                  style={{
                    width: `${((currentIndex + 1) / bookQuotes.length) * 100}%`,
                  }}
                />
              </div>
              <div
                className="absolute w-3 h-3 rounded-full bg-accent shadow-extruded-sm -translate-x-1/2 pointer-events-none transition-[left] duration-150"
                style={{
                  left: `calc(4px + (100% - 8px) * ${currentIndex / Math.max(1, bookQuotes.length - 1)
                    })`,
                }}
              />
            </div>
          )}

          <div className="flex items-center gap-1 px-1.5 text-[11px] font-mono tabular-nums tracking-wider select-none shrink-0">
            <span className="font-bold text-fg-primary">
              {String(currentIndex + 1).padStart(2, '0')}
            </span>
            <span className="text-fg-muted/45">/</span>
            <span className="text-fg-muted">
              {String(bookQuotes.length).padStart(2, '0')}
            </span>
          </div>

          {bookQuotes.length > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next quote"
              className="w-7 h-7 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function FullscreenQuotePage() {
  return (
    <Suspense fallback={null}>
      <FullscreenQuoteContent />
    </Suspense>
  );
}
