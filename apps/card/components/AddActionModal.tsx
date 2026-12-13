'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';
import { BookOpen, Quote as QuoteIcon, X, ArrowUpRight } from 'lucide-react';
import { useCardStore } from '@haveabreak/card/store';
import { toast } from '@haveabreak/ui/components/ui/sonner';

interface AddActionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddActionModal({ isOpen, onClose }: AddActionModalProps) {
  const t = useTranslations();
  const router = useRouter();
  const { books, quotes } = useCardStore();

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

  if (typeof document === 'undefined') return null;

  const handleChooseBook = () => {
    onClose();
    router.push('/card/add-book');
  };

  const handleChooseQuote = () => {
    onClose();
    if (books.length === 0) {
      toast.info(
        t('card.addBookFirstHint', {
          defaultValue: 'Please add a book first before adding quotes.',
        }),
      );
      router.push('/card/add-book');
      return;
    }
    router.push('/card/add-quote');
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          style={{ zIndex: 120 }}
          className="card-theme-dark fixed inset-0 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={onClose}
            style={{ backgroundColor: 'rgba(6, 8, 12, 0.72)' }}
            className="absolute inset-0 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            style={{ borderColor: 'rgba(255, 255, 255, 0.07)' }}
            className="relative z-10 w-full max-w-xl bg-bg-base text-fg-primary shadow-extruded border rounded-[32px] p-6 sm:p-7"
          >
            <div className="flex items-center justify-between mb-6 px-1">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-fg-primary font-title tracking-tight">
                  {t('card.addActionTitle', { defaultValue: 'What would you like to add?' })}
                </h2>
                <p className="text-xs text-fg-muted mt-1">
                  {t('card.addActionSubtitle', {
                    defaultValue: 'Build your reading library or capture a new excerpt',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-10 h-10 rounded-full neumorphic-button flex items-center justify-center text-fg-muted hover:text-fg-primary transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Big Action Card 1: Add Book */}
              <button
                type="button"
                onClick={handleChooseBook}
                style={{ borderColor: 'rgba(255, 255, 255, 0.06)' }}
                className="group relative text-left min-h-[156px] sm:min-h-[204px] p-6 rounded-[24px] bg-bg-base shadow-extruded-sm hover:shadow-extruded active:shadow-inset border hover:border-white/20 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <div className="flex items-start justify-between w-full">
                  <div className="w-12 h-12 rounded-2xl bg-bg-base text-accent flex items-center justify-center shadow-inset-sm group-hover:bg-accent group-hover:text-bg-base transition-colors duration-200">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono text-fg-muted"
                  >
                    {books.length} {t('card.books', { defaultValue: 'books' })}
                    <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="text-lg sm:text-xl font-bold text-fg-primary group-hover:text-accent transition-colors">
                    {t('card.addBook', { defaultValue: 'Add Book' })}
                  </h3>
                  <p className="mt-1.5 text-xs text-fg-muted leading-relaxed">
                    {t('card.addBookCardDesc', {
                      defaultValue: 'Parse via ISBN or enter cover, author & publisher',
                    })}
                  </p>
                </div>
              </button>

              {/* Big Action Card 2: Add Quote */}
              <button
                type="button"
                onClick={handleChooseQuote}
                style={{ borderColor: 'rgba(255, 255, 255, 0.06)' }}
                className="group relative text-left min-h-[156px] sm:min-h-[204px] p-6 rounded-[24px] bg-bg-base shadow-extruded-sm hover:shadow-extruded active:shadow-inset border hover:border-white/20 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <div className="flex items-start justify-between w-full">
                  <div className="w-12 h-12 rounded-2xl bg-bg-base text-accent flex items-center justify-center shadow-inset-sm group-hover:bg-accent group-hover:text-bg-base transition-colors duration-200">
                    <QuoteIcon className="w-6 h-6 rotate-180" />
                  </div>
                  <span
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono text-fg-muted"
                  >
                    {quotes.length} {t('card.quotes', { defaultValue: 'quotes' })}
                    <ArrowUpRight className="w-3 h-3 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="text-lg sm:text-xl font-bold text-fg-primary group-hover:text-accent transition-colors">
                    {t('card.addQuote', { defaultValue: 'Add Quote' })}
                  </h3>
                  <p className="mt-1.5 text-xs text-fg-muted leading-relaxed">
                    {books.length === 0
                      ? t('card.addBookFirstHint', {
                          defaultValue: 'Add your first book to start saving quotes',
                        })
                      : t('card.addQuoteCardDesc', {
                          defaultValue: 'Choose a book and record excerpts, chapter & page',
                        })}
                  </p>
                </div>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
