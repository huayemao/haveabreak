'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useCardStore, selectQuotesWithBooks } from '@haveabreak/card/store';
import { QuoteWithBook } from '@haveabreak/card/types';
import { useVibrantCoverPalette } from '@haveabreak/card/utils/coverPalette';
import QuoteCard from './QuoteCard';
import VolumetricSpotlight from './VolumetricSpotlight';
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
  Lightbulb,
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

export default function CardPageClient() {
  const { books, quotes, deleteQuote, settings } = useCardStore();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<StackCardHandle>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLampOn, setIsLampOn] = useState(true);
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
  const activePalette = useVibrantCoverPalette(
    activeQuote?.book.cover,
    activeQuote ? `${activeQuote.book.id}-${activeQuote.book.title}` : 'default',
  );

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
      <div className="relative flex flex-col items-center justify-center min-h-[calc(100dvh-env(safe-area-inset-top))] px-4">
        <VolumetricSpotlight isOn={isLampOn} />
        <div className="relative z-10 p-12 rounded-[32px] bg-white/8 backdrop-blur-xl border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.5)] text-center max-w-md">
          <Sparkles className="w-12 h-12 text-amber-200 mx-auto mb-4 opacity-80" />
          <p className="text-white/75 mb-8">
            {t('card.noQuotesInFeed', {
              defaultValue: 'No sentences in your feed. Add some books and quotes first!',
            })}
          </p>
          <Link
            href="/card/add-book"
            className="bg-amber-400/90 hover:bg-amber-300 text-[#1A1610] px-8 py-3 rounded-2xl inline-flex items-center gap-2 font-bold transition-all"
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
      className="relative w-full h-[calc(100dvh-env(safe-area-inset-top))] bg-[#151922] overflow-hidden"
    >
      <InstallPrompt appId="card" />

      {/* 3D Pendant Spotlight Fixture + 60fps Volumetric Tyndall Light Rays & Floating Dust Motes */}
      <VolumetricSpotlight
        isOn={isLampOn}
        accentGlow={activePalette.stageGlow}
        trackKey={`${refreshSeed}-${activeIndex}`}
      />

      <PullToRefresh
        onRefresh={handleShuffleDeck}
        disabled={deckQuotes.length <= 1}
        indicatorClassName="text-amber-100/75"
        className="relative z-10 w-full h-full pb-24 md:pb-28 pt-14 sm:pt-16 flex flex-col justify-center items-center gap-4 sm:gap-6 overflow-hidden"
      >
        {({ isRefreshing, triggerRefresh }) => (
          <>
            <motion.div
              animate={{
                y: showUI ? 0 : -80,
                opacity: showUI ? (isLampOn ? 1 : 0.45) : 0,
              }}
              className="text-center shrink-0 px-4 relative z-20 transition-opacity duration-500"
            >
              {!isTauriBuild && (
                <h1 className="text-xl sm:text-2xl font-bold text-amber-50/95 font-title tracking-wide drop-shadow-[0_2px_10px_rgba(255,235,180,0.2)]">
                  {t('card.pageTitle')}
                </h1>
              )}
              <div className="flex items-center justify-center gap-2.5 mt-1.5">
                <span className="text-xs text-white/60 flex items-center gap-1">
                  <Library className="w-3.5 h-3.5 inline text-amber-200/70" />
                  {books.length} {t('card.books', { defaultValue: 'books' })}
                </span>
                <span className="text-white/20">|</span>
                <span className="text-xs text-white/60 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 inline text-amber-200/70" />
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
              controlsVariant="dark"
              swiperClassName="w-[min(72vw,330px)] h-[min(46dvh,370px)] sm:w-[min(64vw,490px)] sm:h-[min(48dvh,390px)] md:w-[min(56vw,590px)] md:h-[min(50dvh,410px)]"
              slideClassName="rounded-[28px] sm:rounded-[32px] overflow-hidden shadow-[0_28px_60px_-12px_rgba(0,0,0,0.68),0_8px_20px_rgba(0,0,0,0.35)] bg-transparent"
              controlsClassName={cn(
                'transition-all duration-300',
                showUI ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none',
              )}
              extraControls={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLampOn((v) => !v)}
                    aria-label={isLampOn ? 'Turn off spotlight' : 'Turn on spotlight'}
                    title={isLampOn ? 'Turn off spotlight' : 'Turn on spotlight'}
                    className={cn(
                      'w-9 h-9 rounded-full border flex items-center justify-center transition-all active:scale-95 cursor-pointer backdrop-blur-md',
                      isLampOn
                        ? 'bg-amber-400/20 border-amber-300/45 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.25)]'
                        : 'bg-white/10 hover:bg-white/18 border-white/15 text-white/50 shadow-[0_6px_16px_rgba(0,0,0,0.35)]',
                    )}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleAutoPlay(containerRef)}
                    aria-label={isAutoPlaying ? 'Pause' : 'Auto Play'}
                    title={isAutoPlaying ? 'Pause' : 'Auto Play'}
                    className={cn(
                      'w-9 h-9 rounded-full border flex items-center justify-center transition-all active:scale-95 cursor-pointer backdrop-blur-md',
                      isAutoPlaying
                        ? 'bg-amber-400/90 border-amber-300/60 text-[#1A1610] shadow-[0_4px_16px_rgba(251,191,36,0.4)]'
                        : 'bg-white/10 hover:bg-white/18 border-white/15 text-white/85 shadow-[0_6px_16px_rgba(0,0,0,0.35)]',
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
                    className="group w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 shadow-[0_6px_16px_rgba(0,0,0,0.35)] backdrop-blur-md flex items-center justify-center text-white/85 hover:text-white transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 transition-transform duration-500 ${
                        isRefreshing ? 'animate-spin text-amber-200' : 'group-hover:rotate-180'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Toggle Fullscreen"
                    title="Toggle Fullscreen"
                    className={cn(
                      'w-9 h-9 rounded-full border flex items-center justify-center transition-all active:scale-95 cursor-pointer backdrop-blur-md',
                      isFullscreen
                        ? 'bg-amber-400/90 border-amber-300/60 text-[#1A1610] shadow-[0_4px_16px_rgba(251,191,36,0.4)]'
                        : 'bg-white/10 hover:bg-white/18 border-white/15 text-white/85 shadow-[0_6px_16px_rgba(0,0,0,0.35)]',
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
                  isLampOn={isLampOn}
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
