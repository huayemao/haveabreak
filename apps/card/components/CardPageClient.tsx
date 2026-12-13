'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useCardStore, selectQuotesWithBooks } from '@haveabreak/card/store';
import { QuoteWithBook } from '@haveabreak/card/types';
import QuoteCard from './QuoteCard';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Plus,
  Sparkles,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
  Copy,
  Check,
  Download,
  Search,
} from 'lucide-react';
import { formatQuoteForCopy, useCopyQuote } from '@haveabreak/card/utils/copyQuote';
import { openCardSearch } from '@haveabreak/card/utils/searchBus';
import ExportCardsModal from './ExportCardsModal';
import { Link, useRouter } from '@/i18n/routing';
import { checkIsTauriMobile, cn, isTauriBuild } from '@/lib/utils';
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
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<StackCardHandle>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [showUI, setShowUI] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTauriMobile] = useState(() => checkIsTauriMobile());
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [exportTargetCard, setExportTargetCard] = useState<QuoteWithBook | null>(null);
  const uiTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const t = useTranslations();
  const { copiedId, copyQuote } = useCopyQuote({
    copied: t('common.copied'),
    copyFailed: t('common.copyFailed'),
  });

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
      <div className="relative flex flex-col items-center justify-center min-h-[calc(100dvh-env(safe-area-inset-top))] px-4 bg-[#12141A]">
        <div className="relative z-10 p-12 rounded-[32px] bg-bg-base shadow-extruded text-center max-w-md">
          <Sparkles className="w-12 h-12 text-accent mx-auto mb-4 opacity-70" />
          <p className="text-fg-muted mb-8">
            {t('card.noQuotesInFeed', {
              defaultValue: 'No sentences in your feed. Add some books and quotes first!',
            })}
          </p>
          <Link
            href="/card/add-book"
            className="neumorphic-button-primary px-8 py-3 rounded-2xl inline-flex items-center gap-2 font-bold"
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
      className="card-theme-dark relative w-full h-[calc(100dvh-env(safe-area-inset-top))] bg-[#12141A] text-fg-primary flex flex-col overflow-hidden"
    >
      <InstallPrompt appId="card" />

      {/* Unified Top Bar */}
      <motion.header
        animate={{ y: showUI ? 0 : -72, opacity: showUI ? 1 : 0 }}
        className="relative z-30 w-full max-w-5xl mx-auto px-5 pt-5 pb-1 flex items-center justify-between gap-4 shrink-0"
      >
        <div className="min-w-0">
          {!isTauriBuild && (
            <h1 className="text-lg sm:text-xl font-bold text-fg-primary font-title truncate">
              {t('card.pageTitle')}
            </h1>
          )}
          <p className="text-[11px] text-fg-muted tracking-wide truncate">
            {books.length} {t('card.books', { defaultValue: 'books' })} · {quotes.length}{' '}
            {t('card.quotes', { defaultValue: 'quotes' })}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-no-pull
            onClick={() => openCardSearch()}
            aria-label={t('card.searchTooltip', { defaultValue: 'Search (⌘K)' })}
            title={t('card.searchTooltip', { defaultValue: 'Search (⌘K)' })}
            className="w-9 h-9 rounded-full neumorphic-button text-fg-muted hover:text-fg-primary flex items-center justify-center transition-all cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {!isTauriMobile && (
            <button
              type="button"
              data-no-pull
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              title="Toggle Fullscreen"
              className={cn(
                '[.is-tauri-mobile_&]:hidden w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer',
                isFullscreen
                  ? 'bg-accent text-white shadow-extruded-sm'
                  : 'neumorphic-button text-fg-muted hover:text-fg-primary',
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </motion.header>

      <PullToRefresh
        onRefresh={handleShuffleDeck}
        disabled={deckQuotes.length <= 1}
        indicatorClassName="text-fg-muted"
        className="relative z-10 w-full flex-1 min-h-0 pb-22 md:pb-26 flex flex-col justify-center items-center overflow-hidden"
      >
        {({ isRefreshing, triggerRefresh }) => (
          <StackCard
            ref={stackRef}
            variant="fan"
            items={deckQuotes}
            getItemKey={getQuoteKey}
            resetKey={`deck-${refreshSeed}`}
            onActiveIndexChange={setActiveIndex}
            swiperClassName="w-[min(70vw,320px,43dvh)] sm:w-[min(44vw,336px,45dvh)] md:w-[min(34vw,372px,47dvh)] aspect-[3/4]"
            slideClassName="rounded-[20px] sm:rounded-[24px] overflow-hidden shadow-[0_26px_54px_-12px_rgba(0,0,0,0.72),0_8px_20px_rgba(0,0,0,0.38)] bg-transparent"
            controlsClassName={cn(
              'transition-all duration-300',
              showUI ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none',
            )}
            extraControls={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!activeQuote) return;
                    void copyQuote(
                      activeQuote.id,
                      formatQuoteForCopy(activeQuote.content, activeQuote.book, locale, {
                        chapter: activeQuote.chapter,
                        page: activeQuote.page,
                      }),
                    );
                  }}
                  disabled={!activeQuote}
                  aria-label={t('card.copyQuote')}
                  title={t('card.copyQuote')}
                  className="w-8 h-8 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 disabled:opacity-35 cursor-pointer"
                >
                  {activeQuote && copiedId === activeQuote.id ? (
                    <Check className="w-3.5 h-3.5 text-accent" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (activeQuote) setExportTargetCard(activeQuote);
                  }}
                  disabled={!activeQuote}
                  aria-label={t('card.exportCard', { defaultValue: 'Export Card' })}
                  title={t('card.exportCard', { defaultValue: 'Export Card' })}
                  className="w-8 h-8 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 disabled:opacity-35 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => toggleAutoPlay(isTauriMobile ? undefined : containerRef)}
                  aria-label={isAutoPlaying ? 'Pause' : 'Auto Play'}
                  title={isAutoPlaying ? 'Pause' : 'Auto Play'}
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer',
                    isAutoPlaying
                      ? 'bg-accent text-white shadow-extruded-sm'
                      : 'bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset',
                  )}
                >
                  {isAutoPlaying ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={triggerRefresh}
                  disabled={isRefreshing || deckQuotes.length <= 1}
                  aria-label="Shuffle"
                  title="Shuffle"
                  className="group w-8 h-8 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 disabled:opacity-35 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 transition-transform duration-500 ${isRefreshing ? 'animate-spin text-accent' : 'group-hover:rotate-180'
                      }`}
                  />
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
                onExport={setExportTargetCard}
                onClick={() => handleQuoteClick(quote.id)}
              />
            )}
          />
        )}
      </PullToRefresh>

      <ExportCardsModal
        isOpen={Boolean(exportTargetCard)}
        onClose={() => setExportTargetCard(null)}
        initialCard={exportTargetCard}
        availableCards={deckQuotes}
      />
    </div>
  );
}
