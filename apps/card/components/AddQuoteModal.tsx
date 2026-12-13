'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'i18n/routing';
import { useSearchParams } from 'next/navigation';
import { Quote } from '@haveabreak/card/types';
import { useCardStore } from '@haveabreak/card/store';
import { motion } from 'motion/react';
import {
  X,
  Quote as QuoteIcon,
  Hash,
  Bookmark,
  Type,
  ChevronDown,
  Check,
  Search,
  Plus,
  AlertCircle,
} from 'lucide-react';
import BookCover from './BookCover';

function normalizeForDuplicateCheck(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

export default function AddQuoteModal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations();
  const { addQuote, updateQuote, books, quotes } = useCardStore();

  const [content, setContent] = useState('');
  const [bookId, setBookId] = useState('');
  const [chapter, setChapter] = useState('');
  const [page, setPage] = useState('');
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bookFilter, setBookFilter] = useState('');

  useEffect(() => {
    const quoteId = searchParams.get('quoteId');
    const bookIdParam = searchParams.get('bookId');

    if (quoteId) {
      const quote = quotes.find((q) => q.id === quoteId);
      if (quote) {
        setEditingQuote(quote);
        setContent(quote.content);
        setBookId(quote.bookId);
        setChapter(quote.chapter || '');
        setPage(quote.page || '');
      }
    } else if (bookIdParam) {
      setBookId(bookIdParam);
    } else if (books.length === 1) {
      setBookId(books[0].id);
    }
  }, [searchParams, quotes, books]);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === bookId) || null,
    [books, bookId],
  );

  const filteredBooks = useMemo(() => {
    const q = bookFilter.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.publisher && b.publisher.toLowerCase().includes(q)),
    );
  }, [books, bookFilter]);

  // Subtle real-time duplicate detection so user immediately sees if a quote was already recorded
  const duplicateMatch = useMemo(() => {
    const normInput = normalizeForDuplicateCheck(content);
    if (normInput.length < 6) return null;

    for (const q of quotes) {
      if (editingQuote && q.id === editingQuote.id) continue;
      const normExisting = normalizeForDuplicateCheck(q.content);
      if (!normExisting) continue;
      if (
        normExisting.includes(normInput) ||
        (normExisting.length >= 8 && normInput.includes(normExisting))
      ) {
        const matchedBook = books.find((b) => b.id === q.bookId);
        return { quote: q, book: matchedBook };
      }
    }
    return null;
  }, [content, quotes, books, editingQuote]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !bookId) return;

    if (editingQuote) {
      await updateQuote(editingQuote.id, {
        content: content.trim(),
        bookId,
        chapter: chapter.trim() || undefined,
        page: page.trim() || undefined,
      });
    } else {
      await addQuote({
        content: content.trim(),
        bookId,
        chapter: chapter.trim() || undefined,
        page: page.trim() || undefined,
      });
    }

    router.back();
  };

  const handleClose = () => {
    router.back();
  };

  const initialBookId = searchParams.get('bookId');
  const showLockedBookPill = Boolean(initialBookId && selectedBook && !pickerOpen && !editingQuote);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ zIndex: 122 }}
      className="fixed inset-0 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="absolute inset-0 bg-bg-base/60 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-lg max-h-[90dvh] bg-bg-base shadow-extruded rounded-[32px] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-7 py-5 border-b border-white/10 shrink-0">
          <h2 className="text-xl font-bold text-fg-primary font-display flex items-center gap-2">
            <QuoteIcon className="w-5 h-5 text-accent rotate-180" />
            {editingQuote
              ? t('card.editQuote', { defaultValue: 'Edit Quote' })
              : t('card.addQuote', { defaultValue: 'Add Quote' })}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="w-10 h-10 rounded-full neumorphic-button flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-7 space-y-5 overflow-y-auto flex-1 min-h-0"
        >
          {/* Book Selector / Current Book Pill */}
          {!editingQuote && (
            <div className="space-y-2">
              {showLockedBookPill && selectedBook ? (
                <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-bg-base shadow-inset-sm border border-white/[0.04]">
                  <div className="flex items-center gap-3 min-w-0">
                    <BookCover
                      src={selectedBook.cover}
                      alt={selectedBook.title}
                      flat
                      roundedClassName="rounded-[4px]"
                      className="w-8 h-11 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-fg-primary truncate">
                        {selectedBook.title}
                      </p>
                      <p className="text-xs text-fg-muted truncate">
                        {selectedBook.author}
                      </p>
                    </div>
                  </div>
                  {books.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-accent hover:bg-white/[0.05] transition-colors shrink-0 cursor-pointer"
                    >
                      {t('card.selectBook', { defaultValue: 'Select Book' })}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <label className="text-sm font-bold text-fg-muted block px-1">
                    {t('card.selectBook', { defaultValue: 'Select Book' })}
                  </label>
                  <button
                    type="button"
                    onClick={() => setPickerOpen((v) => !v)}
                    className="w-full p-3 rounded-2xl bg-bg-base shadow-inset flex items-center justify-between gap-3 text-left transition-all cursor-pointer border border-white/[0.04]"
                  >
                    {selectedBook ? (
                      <div className="flex items-center gap-3 min-w-0">
                        <BookCover
                          src={selectedBook.cover}
                          alt={selectedBook.title}
                          flat
                          roundedClassName="rounded-[4px]"
                          className="w-8 h-11 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-fg-primary truncate">
                            {selectedBook.title}
                          </p>
                          <p className="text-xs text-fg-muted truncate">
                            {selectedBook.author}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-sm text-fg-muted px-1 py-1.5">
                        {t('card.chooseABook', { defaultValue: 'Choose a book...' })}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-fg-muted shrink-0 transition-transform duration-200 ${
                        pickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {pickerOpen && (
                    <div className="rounded-2xl bg-bg-base shadow-inset p-2 space-y-1.5 border border-white/[0.05]">
                      {books.length >= 5 && (
                        <div className="relative px-1 pt-0.5 pb-1">
                          <Search className="w-3.5 h-3.5 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={bookFilter}
                            onChange={(e) => setBookFilter(e.target.value)}
                            placeholder={t('card.searchBooksPlaceholder', {
                              defaultValue: 'Filter books...',
                            })}
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/20 text-xs text-fg-primary outline-none placeholder:text-fg-muted/60"
                          />
                        </div>
                      )}

                      <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                        {filteredBooks.map((b) => {
                          const active = b.id === bookId;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setBookId(b.id);
                                setPickerOpen(false);
                              }}
                              className={`w-full p-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-accent/18 text-fg-primary'
                                  : 'hover:bg-white/[0.05] text-fg-primary'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <BookCover
                                  src={b.cover}
                                  alt={b.title}
                                  flat
                                  roundedClassName="rounded-[3px]"
                                  className="w-7 h-10 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-semibold truncate">
                                    {b.title}
                                  </p>
                                  <p className="text-[11px] text-fg-muted truncate">
                                    {b.author}
                                  </p>
                                </div>
                              </div>
                              {active && (
                                <Check className="w-4 h-4 text-accent shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-1 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => router.replace('/card/add-book')}
                          className="w-full py-2 px-2.5 rounded-xl text-xs font-semibold text-accent hover:bg-accent/10 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            {t('card.addBook', { defaultValue: 'Add Book' })}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Quote Content + Live Duplicate Hint */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <label className="text-sm font-bold text-fg-muted flex items-center gap-2">
                <Type className="w-4 h-4" />
                {t('card.formContent', { defaultValue: 'Quote / Paragraph' })}
              </label>
            </div>
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('card.formContentPlaceholder', {
                defaultValue: 'Write the beautiful sentence or paragraph here...',
              })}
              className="w-full h-36 p-4 rounded-2xl bg-bg-base shadow-inset focus:shadow-inset-deep outline-none transition-all resize-none text-fg-primary"
            />

            {duplicateMatch && (
              <button
                type="button"
                onClick={() =>
                  router.push(`/card/quotes/detail?quoteId=${duplicateMatch.quote.id}`)
                }
                className="w-full text-left px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-300 text-xs flex items-start gap-2 hover:bg-amber-500/18 transition-colors cursor-pointer"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span className="min-w-0 flex-1 leading-snug">
                  <strong className="font-semibold">
                    {t('card.duplicateQuoteHint', {
                      defaultValue: 'Similar quote already recorded',
                    })}
                  </strong>
                  {duplicateMatch.book ? ` · 《${duplicateMatch.book.title}》` : ''}
                  <span className="block text-[11px] text-amber-200/75 line-clamp-1 mt-0.5">
                    {duplicateMatch.quote.content}
                  </span>
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-bold text-fg-muted flex items-center gap-2 px-1">
                <Bookmark className="w-4 h-4" />
                {t('card.formChapter', { defaultValue: 'Chapter' })}
              </label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="e.g. Chapter 1"
                className="w-full p-3 rounded-xl bg-bg-base shadow-inset outline-none text-fg-primary"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-fg-muted flex items-center gap-2 px-1">
                <Hash className="w-4 h-4" />
                {t('card.formPage', { defaultValue: 'Page' })}
              </label>
              <input
                type="text"
                value={page}
                onChange={(e) => setPage(e.target.value)}
                placeholder="e.g. 123"
                className="w-full p-3 rounded-xl bg-bg-base shadow-inset outline-none text-fg-primary"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={!bookId || !content.trim()}
              className="w-full py-3.5 rounded-2xl bg-accent text-white font-bold shadow-extruded-sm hover:scale-[1.01] active:scale-[0.98] disabled:opacity-45 disabled:hover:scale-100 transition-all cursor-pointer"
            >
              {editingQuote
                ? t('card.saveQuote', { defaultValue: 'Save Changes' })
                : t('card.addQuoteBtn', { defaultValue: 'Add Quote' })}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
