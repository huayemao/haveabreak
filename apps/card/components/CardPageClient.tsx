'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useCardStore, selectQuotesWithBooks } from '@haveabreak/card/store';
import { QuoteWithBook } from '@haveabreak/card/types';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import QuoteCard from './QuoteCard';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import {
  Plus,
  Library,
  Sparkles,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
} from 'lucide-react';
import { Link, useRouter } from '@/i18n/routing';
import { cn, isTauriBuild } from '@/lib/utils';
import { useAutoPlay } from '@haveabreak/utils/hooks/useAutoPlay';
import StackCard, { StackCardHandle } from '@haveabreak/ui/components/StackCard';
import PullToRefresh from '@haveabreak/ui/components/PullToRefresh';
import InstallPrompt from '@/components/InstallPrompt';

function shuffleQuotes(list: QuoteWithBook[]): QuoteWithBook[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Realistic Recessed Gallery Wall-Wash Spotlight:
 * Uses true 2D SVG <feGaussianBlur> from an off-screen overhead origin (zero hard clip-path lines,
 * zero cartoon lamp pill, zero milky haze washing out the book cover).
 */
function StageOverheadSpotlight({ activeQuote }: { activeQuote?: QuoteWithBook }) {
  const palette = useVibrantCoverPalette(
    activeQuote?.book.cover,
    activeQuote ? `${activeQuote.book.id}-${activeQuote.book.title}` : 'default',
  );

  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* Gallery Wall Peripheral Falloff: upper/outer room gently shaded so overhead wash light feels luminous */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          background: `
            radial-gradient(ellipse 58% 68% at 50% 34%, rgba(255,255,255,0.42) 0%, rgba(224,229,236,0) 56%, rgba(138,152,175,0.42) 100%),
            radial-gradient(ellipse 46% 40% at 50% 52%, ${palette.stageGlow} 0%, transparent 72%)
          `,
        }}
      />

      {/* True Gaussian Volumetric Overhead Beam originating above the top edge */}
      <svg
        viewBox="0 0 1000 800"
        preserveAspectRatio="xMidYMin slice"
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(140vw,1200px)] h-[85dvh] opacity-95"
      >
        <defs>
          <filter id="card-spot-wide" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="58" />
          </filter>
          <filter id="card-spot-core" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="32" />
          </filter>
          <linearGradient id="card-beam-outer" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.92" />
            <stop offset="38%" stopColor="#FFFDF7" stopOpacity="0.52" />
            <stop offset="75%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="card-beam-core" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="32%" stopColor="#FFFEF9" stopOpacity="0.68" />
            <stop offset="68%" stopColor="#FFFDF6" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Wide soft atmospheric penumbra cone */}
        <polygon
          points="430,-90 570,-90 880,680 120,680"
          fill="url(#card-beam-outer)"
          filter="url(#card-spot-wide)"
        />

        {/* Focused central wash core */}
        <polygon
          points="468,-90 532,-90 730,560 270,560"
          fill="url(#card-beam-core)"
          filter="url(#card-spot-core)"
        />
      </svg>
    </div>
  );
}

export default function CardPageClient() {
  const { books, quotes, deleteQuote, settings } = useCardStore();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<StackCardHandle>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [showUI, setShowUI] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshSeed, setRefreshSeed] = useState(0);
  const uiTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const t = useTranslations();

  const quotesWithBooks = useMemo(
    () => selectQuotesWithBooks({ books, quotes } as Parameters<typeof selectQuotesWithBooks>[0]),
    [books, quotes],
  );

  const deckQuotes = useMemo(() => {
    if (quotesWithBooks.length <= 1) return quotesWithBooks;
    return shuffleQuotes(quotesWithBooks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotesWithBooks, refreshSeed]);

  const activeQuote = deckQuotes[activeIndex] ?? deckQuotes[0];

  const handleNext = useCallback(() => {
    stackRef.current?.next();
  }, []);

  const { isAutoPlaying, toggleAutoPlay } = useAutoPlay({
    onNext: handleNext,
    interval: settings.swipeInterval,
  });

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);

    const resetUITimer = () => {
      setShowUI(true);
      if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
      uiTimeoutRef.current = setTimeout(() => {
        if (isAutoPlaying || !!document.fullscreenElement) {
          setShowUI(false);
        }
      }, 3000);
    };

    window.addEventListener('mousemove', resetUITimer);
    window.addEventListener('touchstart', resetUITimer);
    resetUITimer();

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('mousemove', resetUITimer);
      window.removeEventListener('touchstart', resetUITimer);
      if (uiTimeoutRef.current) clearTimeout(uiTimeoutRef.current);
    };
  }, [isAutoPlaying]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  const handleShuffleDeck = useCallback(() => {
    setRefreshSeed((prev) => prev + 1);
  }, []);

  const handleEditQuote = useCallback(
    (quoteId: string) => {
      const quote = quotes.find((q) => q.id === quoteId);
      if (quote) {
        router.push(`/card/add-quote?quoteId=${quote.id}`);
      }
    },
    [quotes, router],
  );

  const handleDeleteQuote = useCallback(
    (quoteId: string) => {
      if (
        confirm(
          t('card.confirmDeleteQuote', {
            defaultValue: 'Are you sure you want to delete this quote?',
          }),
        )
      ) {
        deleteQuote(quoteId);
      }
    },
    [deleteQuote, t],
  );

  const handleQuoteClick = useCallback(
    (quoteId: string) => {
      router.push(`/card/quotes/detail?quoteId=${quoteId}`);
    },
    [router],
  );

  const getQuoteKey = useCallback((item: QuoteWithBook) => item.id, []);

  if (deckQuotes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="p-12 rounded-[32px] bg-bg-base shadow-extruded text-center max-w-md">
          <Sparkles className="w-12 h-12 text-primary mx-auto mb-4 opacity-50" />
          <p className="text-fg-muted mb-8">
            {t('card.noQuotesInFeed', {
              defaultValue: 'No sentences in your feed. Add some books and quotes first!',
            })}
          </p>
          <Link
            href="/card/add-book"
            className="neumorphic-button-primary px-8 py-3 rounded-2xl flex items-center gap-2 mx-auto font-bold"
          >
            <Plus className="w-5 h-5" />
            {t('card.getStarted', { defaultValue: 'Get Started' })}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[calc(100dvh-env(safe-area-inset-top))] bg-bg-base transition-colors duration-500 overflow-hidden"
    >
      <InstallPrompt appId="card" />

      {/* External Overhead Spotlight shining from ABOVE down onto the center card */}
      <StageOverheadSpotlight activeQuote={activeQuote} />

      <PullToRefresh
        onRefresh={handleShuffleDeck}
        disabled={deckQuotes.length <= 1}
        className="relative z-10 w-full h-full pb-24 md:pb-28 pt-5 flex flex-col justify-center items-center gap-5 sm:gap-7 overflow-hidden"
      >
        {({ isRefreshing, triggerRefresh }) => (
          <>
            <motion.div
              animate={{ y: showUI ? 0 : -80, opacity: showUI ? 1 : 0 }}
              className="text-center shrink-0 px-4 relative z-20"
            >
              {!isTauriBuild && (
                <>
                  <h1 className="text-2xl font-bold text-fg-primary font-title">
                    {t('card.pageTitle')}
                  </h1>
                  <p className="text-sm text-fg-muted mt-1">{t('card.pageSubtitle')}</p>
                </>
              )}
              <div className="flex items-center justify-center gap-2 mt-2.5">
                <span className="text-xs sm:text-sm text-fg-muted flex items-center gap-1">
                  <Library className="w-3.5 h-3.5 inline" />
                  {books.length} {t('card.books', { defaultValue: 'books' })}
                </span>
                <span className="text-fg-muted/30">|</span>
                <span className="text-xs sm:text-sm text-fg-muted flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 inline" />
                  {quotes.length} {t('card.quotes', { defaultValue: 'quotes' })}
                </span>
              </div>
            </motion.div>

            <StackCard
              ref={stackRef}
              items={deckQuotes}
              getItemKey={getQuoteKey}
              resetKey={`deck-${refreshSeed}`}
              onActiveIndexChange={setActiveIndex}
              swiperClassName="w-[min(72vw,330px)] h-[min(46dvh,370px)] sm:w-[min(64vw,490px)] sm:h-[min(48dvh,390px)] md:w-[min(56vw,590px)] md:h-[min(50dvh,410px)]"
              slideClassName="rounded-[28px] sm:rounded-[32px] overflow-hidden shadow-[0_24px_48px_-12px_rgba(30,41,59,0.32),0_6px_16px_rgba(30,41,59,0.14)] bg-transparent"
              controlsClassName={cn(
                'transition-all duration-300',
                showUI ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none',
              )}
              extraControls={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAutoPlay(containerRef)}
                    aria-label={isAutoPlaying ? 'Pause' : 'Auto Play'}
                    title={isAutoPlaying ? 'Pause' : 'Auto Play'}
                    className={cn(
                      'w-9 h-9 rounded-full border border-white/20 flex items-center justify-center transition-all active:scale-95 cursor-pointer',
                      isAutoPlaying
                        ? 'bg-accent text-white shadow-extruded-sm'
                        : 'bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset text-fg-muted hover:text-fg-primary',
                    )}
                  >
                    {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={triggerRefresh}
                    disabled={isRefreshing || deckQuotes.length <= 1}
                    aria-label="Shuffle"
                    title="Shuffle"
                    className="group w-9 h-9 rounded-full bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset border border-white/20 flex items-center justify-center text-fg-muted hover:text-fg-primary transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 transition-transform duration-500 ${
                        isRefreshing ? 'animate-spin' : 'group-hover:rotate-180'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Toggle Fullscreen"
                    title="Toggle Fullscreen"
                    className={cn(
                      'w-9 h-9 rounded-full border border-white/20 flex items-center justify-center transition-all active:scale-95 cursor-pointer',
                      isFullscreen
                        ? 'bg-accent text-white shadow-extruded-sm'
                        : 'bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset text-fg-muted hover:text-fg-primary',
                    )}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              }
              renderItem={(quote, { isFront }) => (
                <QuoteCard
                  card={quote}
                  isActive={isFront}
                  fillContainer
                  onEdit={handleEditQuote}
                  onDelete={handleDeleteQuote}
                  onClick={() => handleQuoteClick(quote.id)}
                />
              )}
            />
          </>
        )}
      </PullToRefresh>
    </div>
  );
}
