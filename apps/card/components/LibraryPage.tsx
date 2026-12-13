'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useCardStore } from '@haveabreak/card/store';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import { Plus, Book as BookIcon, Edit3, Trash2, Search } from 'lucide-react';
import { openCardSearch } from '@haveabreak/card/utils/searchBus';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@haveabreak/ui/components/ui/context-menu';
import { motion, useReducedMotion } from 'motion/react';
import { Book } from '@haveabreak/card/types';
import BookCover from './BookCover';

/**
 * Web frosted-acrylic approximation for tinted PMMA book-ledge front guards,
 * tuned for QuoteLite's dark neumorphic gallery wall (#1A1D23).
 */
interface ShelfAcrylicTone {
  id: string;
  fill: string;
  solidFallback: string;
  borderColor: string;
  topBevel: string;
  floorTint: string;
}

const SHELF_ACRYLIC_TONES: ShelfAcrylicTone[] = [
  {
    id: 'amber',
    fill: 'linear-gradient(180deg, rgba(224, 142, 48, 0.44) 0%, rgba(182, 102, 22, 0.56) 100%)',
    solidFallback: 'rgba(146, 86, 24, 0.92)',
    borderColor: 'rgba(255, 204, 138, 0.34)',
    topBevel: 'rgba(255, 224, 176, 0.62)',
    floorTint: 'rgba(88, 46, 8, 0.52)',
  },
  {
    id: 'cobalt',
    fill: 'linear-gradient(180deg, rgba(64, 144, 232, 0.42) 0%, rgba(36, 102, 188, 0.54) 100%)',
    solidFallback: 'rgba(34, 86, 154, 0.92)',
    borderColor: 'rgba(168, 214, 255, 0.34)',
    topBevel: 'rgba(204, 234, 255, 0.60)',
    floorTint: 'rgba(14, 48, 96, 0.52)',
  },
  {
    id: 'quartz',
    fill: 'linear-gradient(180deg, rgba(232, 238, 248, 0.16) 0%, rgba(154, 166, 186, 0.24) 100%)',
    solidFallback: 'rgba(54, 60, 72, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
    topBevel: 'rgba(255, 255, 255, 0.52)',
    floorTint: 'rgba(18, 22, 30, 0.48)',
  },
  {
    id: 'sage',
    fill: 'linear-gradient(180deg, rgba(68, 164, 138, 0.38) 0%, rgba(40, 118, 98, 0.50) 100%)',
    solidFallback: 'rgba(34, 96, 80, 0.92)',
    borderColor: 'rgba(170, 238, 218, 0.30)',
    topBevel: 'rgba(202, 248, 234, 0.54)',
    floorTint: 'rgba(14, 56, 46, 0.50)',
  },
];

function getShelfColumns(width: number): number {
  if (width >= 1024) return 5;
  if (width >= 640) return 4;
  return 3;
}

function ShelfRivet({ position }: { position: 'left' | 'right' }) {
  const posClass =
    position === 'left'
      ? 'left-2 sm:left-3 lg:left-3.5'
      : 'right-2 sm:right-3 lg:right-3.5';

  return (
    <span
      aria-hidden="true"
      className={`absolute ${posClass} top-1/2 -translate-y-1/2 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.62),0_0_0_1.5px_rgba(12,15,20,0.48),0_0_0_2.5px_rgba(255,255,255,0.14)]`}
      style={{
        background:
          'conic-gradient(from 215deg at 46% 44%, #8B93A1 0deg, #F5F7FA 54deg, #9CA4B2 114deg, #555C69 184deg, #E2E7EF 244deg, #747C8B 314deg, #8B93A1 360deg)',
      }}
    >
      <span className="w-[62%] h-[1.5px] rounded-full bg-black/42 rotate-[-28deg] shadow-[0_0.5px_0_rgba(255,255,255,0.55)]" />
    </span>
  );
}

function AcrylicShelfGuard({ tone }: { tone: ShelfAcrylicTone }) {
  return (
    <div
      aria-hidden="true"
      data-shelf-tone={tone.id}
      style={
        {
          '--shelf-fill': tone.fill,
          '--shelf-solid': tone.solidFallback,
          borderColor: tone.borderColor,
        } as React.CSSProperties
      }
      className="shelf-acrylic-guard pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[46px] sm:h-[56px] lg:h-[62px] rounded-[12px] sm:rounded-[14px] border overflow-hidden shadow-[0_18px_28px_-10px_rgba(2,4,8,0.92),0_6px_12px_-3px_rgba(0,0,0,0.68)]"
    >
      {/* Diagonal surface sheen across the acrylic sheet */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(112deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.05) 34%, rgba(255,255,255,0) 58%, rgba(255,255,255,0.10) 100%)',
        }}
      />

      {/* Polished top cut-edge specular highlight */}
      <div
        className="absolute inset-x-0 top-0 h-[1.5px]"
        style={{ background: tone.topBevel }}
      />

      {/* Bent U-channel bottom return where book edges rest */}
      <div
        className="absolute inset-x-0 bottom-0 h-[6px] sm:h-[7px] border-t border-white/12"
        style={{ background: tone.floorTint }}
      />

      {/* Left & right brushed stainless-steel standoff rivets */}
      <ShelfRivet position="left" />
      <ShelfRivet position="right" />
    </div>
  );
}

export default function LibraryPage() {
  const { books, quotes, deleteBook } = useCardStore();
  const t = useTranslations();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  const [columns, setColumns] = useState<number>(() =>
    typeof window !== 'undefined' ? getShelfColumns(window.innerWidth) : 3,
  );

  useEffect(() => {
    const updateCols = () => {
      const next = getShelfColumns(window.innerWidth);
      setColumns((prev) => (prev !== next ? next : prev));
    };
    updateCols();
    window.addEventListener('resize', updateCols, { passive: true });
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  const quoteCountByBook = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of quotes) {
      map.set(q.bookId, (map.get(q.bookId) ?? 0) + 1);
    }
    return map;
  }, [quotes]);

  const shelfRows = useMemo(() => {
    const rows: Book[][] = [];
    for (let i = 0; i < books.length; i += columns) {
      rows.push(books.slice(i, i + columns));
    }
    return rows;
  }, [books, columns]);

  const handleDeleteBook = (bookId: string) => {
      if (
        confirm(
          t('card.confirmDeleteBook', {
            defaultValue: 'Are you sure you want to delete this book and all its quotes?',
          }),
        )
      ) {
        deleteBook(bookId);
      }
    };

    const handleEditBook = (book: Book) => {
      router.push(`/card/add-book?bookId=${book.id}`);
    };

    return (
          <div className="w-full max-w-5xl mx-auto px-0 sm:px-2 pt-5 pb-28 sm:pb-32">
            {/* Header */}
            <div className="flex items-center justify-between gap-4 mb-8 sm:mb-10 px-1">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-fg-primary font-title tracking-tight truncate">
                  {t('card.library', { defaultValue: 'Library' })}
                </h1>
                <p className="text-xs text-fg-muted mt-1 tracking-wide truncate">
                  {books.length} {t('card.books', { defaultValue: 'books' })} · {quotes.length}{' '}
                  {t('card.quotes', { defaultValue: 'quotes' })}
                </p>
              </div>

              {books.length > 0 && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCardSearch()}
                    aria-label={t('card.searchTooltip', { defaultValue: 'Search (⌘K)' })}
                    title={t('card.searchTooltip', { defaultValue: 'Search (⌘K)' })}
                    className="neumorphic-button w-10 h-10 rounded-2xl flex items-center justify-center text-fg-muted hover:text-fg-primary active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <Link
                    href="/card/add-book"
                    className="neumorphic-button shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-fg-primary active:scale-[0.98] transition-all whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('card.addBook', { defaultValue: 'Add Book' })}</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Empty Bookshelf State */}
            {books.length === 0 ? (
                <div className="pt-4">
                  <div className="relative pt-8 pb-[8px]">
                    <div className="relative z-10 flex flex-col items-center justify-end px-8 pb-6 min-h-[180px]">
                      <div className="w-24 h-34 rounded-[5px] border border-dashed border-fg-muted/25 bg-bg-base/60 shadow-inset-sm flex items-center justify-center mb-3">
                        <BookIcon className="w-8 h-8 text-fg-muted/35" />
                      </div>
                    </div>
                    <AcrylicShelfGuard tone={SHELF_ACRYLIC_TONES[2]} />
                  </div>

                  <div className="mt-8 text-center">
                    <p className="text-sm text-fg-muted mb-5">
                      {t('card.noBooks', { defaultValue: 'No books in your library yet.' })}
                    </p>
                    <Link
                      href="/card/add-book"
                      className="neumorphic-button-primary px-6 py-3 rounded-2xl inline-flex items-center gap-2 text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t('card.addBook', { defaultValue: 'Add Book' })}</span>
                    </Link>
                  </div>
                </div>
                ) : (
                          <div className="space-y-10 sm:space-y-12">
                            {shelfRows.map((rowBooks, rowIndex) => {
                              const tone = SHELF_ACRYLIC_TONES[rowIndex % SHELF_ACRYLIC_TONES.length];

                  return (
                  <motion.section
                    key={rowBooks.map((b) => b.id).join('-')}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.34,
                      delay: Math.min(rowIndex * 0.06, 0.24),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative pt-3"
                  >
                    {/* Soft grounding wall shadow behind the standing books */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-4 bottom-3 h-20 rounded-full blur-xl opacity-65"
                      style={{
                        background:
                          'radial-gradient(ellipse 85% 70% at 50% 100%, rgba(3, 5, 10, 0.88) 0%, transparent 78%)',
                      }}
                    />

                    {/* Standing books resting on the inner floor of the U-channel */}
                    <div className="relative z-10 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5 lg:gap-6 items-end px-6 sm:px-9 lg:px-11 pb-[6px] sm:pb-[8px]">
                      {rowBooks.map((book) => {
                        const quoteCount = quoteCountByBook.get(book.id) ?? 0;

                        return (
                          <ContextMenu key={book.id}>
                            <ContextMenuTrigger className="block w-full min-w-0">
                              <Link
                                href={`/card/library/detail?bookId=${book.id}`}
                                aria-label={`${book.title} · ${book.author}`}
                                className="group relative block w-full focus:outline-none"
                              >
                                <div className="transition-transform duration-300 ease-out group-hover:-translate-y-2.5 group-focus-visible:-translate-y-2.5 active:-translate-y-1 motion-reduce:transition-none motion-reduce:transform-none">
                                  <BookCover
                                    variant="shelf"
                                    src={book.cover}
                                    alt={book.title}
                                    author={book.author}
                                    roundedClassName="rounded-[4px] sm:rounded-[5px]"
                                    rectShadowClassName="shadow-[0_12px_22px_-4px_rgba(0,0,0,0.78),-2px_4px_10px_rgba(0,0,0,0.45)]"
                                    className="w-full aspect-[1/1.46]"
                                  />
                                </div>

                                {/* Subtle hover / keyboard-focus museum placard above the shelf */}
                                <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 z-30 max-w-[160px] px-2.5 py-1 rounded-full bg-[#15181F]/95 border border-white/10 shadow-extruded-sm opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition-all duration-200 whitespace-nowrap">
                                  <span className="block text-[11px] font-medium text-fg-primary truncate">
                                    {book.title}
                                    {quoteCount > 0 ? ` · ${quoteCount}` : ''}
                                  </span>
                                </div>
                              </Link>
                            </ContextMenuTrigger>

                            <ContextMenuContent className="w-48">
                              <ContextMenuItem
                                onClick={() => handleEditBook(book)}
                                className="gap-2"
                              >
                                <Edit3 className="w-4 h-4" />
                                {t('card.editBook', { defaultValue: 'Edit Book' })}
                              </ContextMenuItem>
                              <ContextMenuSeparator />
                              <ContextMenuItem
                                onClick={() => handleDeleteBook(book.id)}
                                className="gap-2 text-red-500 focus:text-red-500"
                              >
                                <Trash2 className="w-4 h-4" />
                                {t('card.deleteBook', { defaultValue: 'Delete Book' })}
                              </ContextMenuItem>
                            </ContextMenuContent>
                          </ContextMenu>
                        );
                      })}
                    </div>

                    {/* Translucent tinted acrylic front guard + stainless-steel rivets */}
                    <AcrylicShelfGuard tone={tone} />
                  </motion.section>
                  );
          })}
                </div>
      )}

                <style jsx global>{`
        .shelf-acrylic-guard {
          background: var(--shelf-fill);
          backdrop-filter: blur(7px) saturate(145%);
          -webkit-backdrop-filter: blur(7px) saturate(145%);
        }
        @media (prefers-reduced-transparency: reduce) {
          .shelf-acrylic-guard {
            background: var(--shelf-solid);
            backdrop-filter: none;
            -webkit-backdrop-filter: none;
          }
        }
      `}</style>
              </div>
            );
}
