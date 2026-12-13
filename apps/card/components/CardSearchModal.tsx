'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import {
  Search,
  X,
  BookOpen,
  Quote as QuoteIcon,
  Plus,
  Copy,
  Check,
  Filter,
  ArrowRight,
} from 'lucide-react';
import { useCardStore } from '@haveabreak/card/store';
import { Book, Quote } from '@haveabreak/card/types';
import { formatQuoteForCopy, useCopyQuote } from '@haveabreak/card/utils/copyQuote';
import BookCover from './BookCover';

interface CardSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialBookId?: string | null;
  initialQuery?: string;
}

type SearchScope = 'all' | 'quotes' | 'books';

function normalizeCompact(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

function HighlightedText({
  text,
  query,
  className = '',
}: {
  text: string;
  query: string;
  className?: string;
}) {
  const trimmed = query.trim();
  if (!trimmed) {
    return <span className={className}>{text}</span>;
  }

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));

  if (parts.length <= 1) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-accent/30 text-white rounded-[3px] px-0.5 font-medium"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </span>
  );
}

export default function CardSearchModal({
  isOpen,
  onClose,
  initialBookId = null,
  initialQuery = '',
}: CardSearchModalProps) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { books, quotes } = useCardStore();
  const { copiedId, copyQuote } = useCopyQuote({
    copied: t('common.copied'),
    copyFailed: t('common.copyFailed'),
  });

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<SearchScope>('all');
  const [scopedBookId, setScopedBookId] = useState<string | null>(initialBookId);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery || '');
    setScopedBookId(initialBookId || null);
    setScope(initialBookId ? 'quotes' : 'all');
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [isOpen, initialBookId, initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const quoteCountByBook = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of quotes) {
      map.set(q.bookId, (map.get(q.bookId) ?? 0) + 1);
    }
    return map;
  }, [quotes]);

  const scopedBook = scopedBookId ? bookMap.get(scopedBookId) || null : null;

  const { matchedBooks, matchedQuotes } = useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    const compactQ = normalizeCompact(query);

    const matchStr = (target: string | undefined) => {
      if (!target) return false;
      if (!rawQ) return true;
      if (target.toLowerCase().includes(rawQ)) return true;
      if (compactQ.length >= 2 && normalizeCompact(target).includes(compactQ)) {
        return true;
      }
      return false;
    };

    const nextBooks = scopedBook
      ? []
      : books.filter((b) => {
          if (!rawQ) return true;
          return (
            matchStr(b.title) ||
            matchStr(b.author) ||
            matchStr(b.translator) ||
            matchStr(b.publisher) ||
            matchStr(b.isbn)
          );
        });

    const candidateQuotes = scopedBook
      ? quotes.filter((q) => q.bookId === scopedBook.id)
      : quotes;

    const nextQuotes = candidateQuotes
      .filter((q) => {
        if (!rawQ) return true;
        const b = bookMap.get(q.bookId);
        return (
          matchStr(q.content) ||
          matchStr(q.chapter) ||
          matchStr(q.page) ||
          (!scopedBook && b && (matchStr(b.title) || matchStr(b.author)))
        );
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    return {
      matchedBooks: rawQ ? nextBooks : nextBooks.slice(0, 6),
      matchedQuotes: rawQ ? nextQuotes : nextQuotes.slice(0, 12),
    };
  }, [query, books, quotes, scopedBook, bookMap]);

  if (typeof document === 'undefined') return null;

  const showBooksSection = !scopedBook && (scope === 'all' || scope === 'books');
  const showQuotesSection = scope === 'all' || scope === 'quotes' || Boolean(scopedBook);
  const hasQuery = query.trim().length > 0;
  const totalVisibleResults =
    (showBooksSection ? matchedBooks.length : 0) +
    (showQuotesSection ? matchedQuotes.length : 0);

  const handleOpenBook = (bookId: string) => {
    onClose();
    router.push(`/card/library/detail?bookId=${bookId}`);
  };

  const handleOpenQuote = (quote: Quote) => {
    onClose();
    router.push(`/card/quotes/detail?quoteId=${quote.id}`);
  };

  const handleQuickAddFromSearch = () => {
    const targetBookId = scopedBook?.id;
    onClose();
    if (books.length === 0) {
      router.push('/card/add-book');
    } else if (targetBookId) {
      router.push(`/card/add-quote?bookId=${targetBookId}`);
    } else {
      router.push('/card/add-quote');
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          style={{ zIndex: 125 }}
          className="card-theme-dark fixed inset-0 flex items-start justify-center px-3 sm:px-5 pt-16 sm:pt-24 pb-6"
        >
          <div
            onClick={onClose}
            style={{ backgroundColor: 'rgba(6, 8, 12, 0.72)' }}
            className="absolute inset-0 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
            className="relative z-10 w-full max-w-xl max-h-[80dvh] bg-[#171A22] text-fg-primary border border-white/[0.08] shadow-[0_28px_72px_rgba(0,0,0,0.82)] rounded-[26px] overflow-hidden flex flex-col"
          >
            {/* Top Spotlight Input Bar */}
            <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-white/10 shrink-0 space-y-3">
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-accent shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    scopedBook
                      ? t('card.searchInBookPlaceholder', {
                          defaultValue: 'Search quotes, chapter or page in this book...',
                        })
                      : t('card.searchGlobalPlaceholder', {
                          defaultValue:
                            'Search books, quotes, chapters... (verify if recorded)',
                        })
                  }
                  className="flex-1 min-w-0 bg-transparent text-sm sm:text-[15px] text-fg-primary placeholder:text-fg-muted/60 outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Clear"
                    className="w-6 h-6 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-fg-muted hover:text-fg-primary transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono text-fg-muted hover:text-fg-primary transition-colors cursor-pointer shrink-0"
                >
                  ESC
                </button>
              </div>

              {/* Scope Chips + Active Book Filter Chip */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {scopedBook ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-accent/20 border border-accent/35 text-xs font-medium text-white max-w-full">
                      <Filter className="w-3 h-3 text-accent-light shrink-0" />
                      <span className="truncate max-w-[200px] sm:max-w-[280px]">
                        {scopedBook.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setScopedBookId(null);
                          setScope('all');
                        }}
                        title={t('card.searchClearBookScope', {
                          defaultValue: 'Search all books',
                        })}
                        className="w-4 h-4 rounded-full hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setScopedBookId(null);
                        setScope('all');
                      }}
                      className="text-[11px] text-fg-muted hover:text-fg-primary transition-colors cursor-pointer"
                    >
                      {t('card.searchSwitchGlobal', {
                        defaultValue: 'Switch to global',
                      })}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'all',
                          label: t('card.searchScopeAll', { defaultValue: 'All' }),
                        },
                        {
                          id: 'quotes',
                          label: `${t('card.quotes', { defaultValue: 'Quotes' })}${
                            hasQuery ? ` (${matchedQuotes.length})` : ''
                          }`,
                        },
                        {
                          id: 'books',
                          label: `${t('card.books', { defaultValue: 'Books' })}${
                            hasQuery ? ` (${matchedBooks.length})` : ''
                          }`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setScope(tab.id)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          scope === tab.id
                            ? 'bg-accent text-white shadow-sm'
                            : 'bg-white/[0.05] hover:bg-white/[0.1] text-fg-muted hover:text-fg-primary'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {hasQuery && (
                  <span className="text-[11px] text-fg-muted font-mono">
                    {totalVisibleResults}{' '}
                    {t('card.searchResultsCount', { defaultValue: 'matches' })}
                  </span>
                )}
              </div>
            </div>

            {/* Results Viewport */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
              {totalVisibleResults === 0 ? (
                <div className="py-10 px-4 text-center space-y-3">
                  <p className="text-sm font-medium text-fg-primary">
                    {t('card.searchNoMatchTitle', {
                      defaultValue: 'No matching books or quotes found',
                    })}
                  </p>
                  <p className="text-xs text-fg-muted max-w-xs mx-auto leading-relaxed">
                    {t('card.searchNoMatchDesc', {
                      defaultValue:
                        'This excerpt has not been recorded yet. You can add it right away.',
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={handleQuickAddFromSearch}
                    className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold shadow-sm hover:bg-accent-light transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {books.length === 0
                        ? t('card.addBook', { defaultValue: 'Add Book' })
                        : t('card.addQuote', { defaultValue: 'Add Quote' })}
                    </span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Matched Books */}
                  {showBooksSection && matchedBooks.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-accent" />
                          {t('card.books', { defaultValue: 'Books' })}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {matchedBooks.map((b) => {
                          const qCount = quoteCountByBook.get(b.id) ?? 0;
                          return (
                            <div
                              key={b.id}
                              className="group flex items-center justify-between gap-2 p-2 rounded-2xl hover:bg-white/[0.05] transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenBook(b.id)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <BookCover
                                  src={b.cover}
                                  alt={b.title}
                                  flat
                                  roundedClassName="rounded-[4px]"
                                  className="w-8 h-11 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-bold text-fg-primary truncate">
                                    <HighlightedText text={b.title} query={query} />
                                  </p>
                                  <p className="text-xs text-fg-muted truncate">
                                    <HighlightedText text={b.author} query={query} />
                                    {b.publisher ? ` · ${b.publisher}` : ''}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {qCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setScopedBookId(b.id);
                                      setScope('quotes');
                                      inputRef.current?.focus();
                                    }}
                                    title={t('card.searchFilterInBook', {
                                      defaultValue: 'Search inside this book',
                                    })}
                                    className="px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-accent/25 text-[11px] text-fg-muted hover:text-white transition-colors cursor-pointer"
                                  >
                                    {qCount} {t('card.quotes', { defaultValue: 'quotes' })}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleOpenBook(b.id)}
                                  className="w-7 h-7 rounded-full hover:bg-white/[0.08] flex items-center justify-center text-fg-muted hover:text-fg-primary transition-colors cursor-pointer"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Matched Quotes */}
                  {showQuotesSection && matchedQuotes.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <QuoteIcon className="w-3.5 h-3.5 text-accent rotate-180" />
                          {t('card.quotes', { defaultValue: 'Quotes' })}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {matchedQuotes.map((q) => {
                          const b = bookMap.get(q.bookId);
                          const pageText = q.page
                            ? `${t('card.pagePrefix')}${q.page}${t('card.pageSuffix')}`
                            : null;
                          const locMeta = [q.chapter, pageText]
                            .filter(Boolean)
                            .join(' · ');

                          return (
                            <div
                              key={q.id}
                              className="group relative p-3 rounded-2xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.04] transition-colors flex items-start justify-between gap-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => handleOpenQuote(q)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <p className="text-xs sm:text-sm text-fg-primary leading-relaxed font-body line-clamp-3">
                                  <HighlightedText text={q.content} query={query} />
                                </p>
                                <div className="mt-2 flex items-center gap-2 text-[11px] text-fg-muted flex-wrap">
                                  {b && !scopedBook && (
                                    <span className="font-semibold text-fg-primary/80">
                                      《<HighlightedText text={b.title} query={query} />》
                                    </span>
                                  )}
                                  {locMeta && (
                                    <span className="opacity-80">
                                      <HighlightedText text={locMeta} query={query} />
                                    </span>
                                  )}
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void copyQuote(
                                    q.id,
                                    formatQuoteForCopy(q.content, b, locale, {
                                      chapter: q.chapter,
                                      page: q.page,
                                    }),
                                  )
                                }
                                aria-label={t('card.copyQuote')}
                                title={t('card.copyQuote')}
                                className="w-7 h-7 rounded-full bg-white/[0.04] hover:bg-white/[0.12] flex items-center justify-center text-fg-muted hover:text-fg-primary opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-80 transition-all shrink-0 cursor-pointer"
                              >
                                {copiedId === q.id ? (
                                  <Check className="w-3.5 h-3.5 text-accent" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
