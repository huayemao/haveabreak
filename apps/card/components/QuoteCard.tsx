'use client';

import { QuoteWithBook } from '@haveabreak/card/types';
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

interface QuoteCardProps {
  card: QuoteWithBook;
  isActive?: boolean;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  isFullscreen?: boolean;
  fillContainer?: boolean;
  onClick?: () => void;
}

export default function QuoteCard({
  card,
  isActive = true,
  onEdit,
  onDelete,
  isFullscreen = false,
  fillContainer = false,
  onClick,
}: QuoteCardProps) {
  const { content, book, chapter, page } = card;
  const router = useRouter();
  const t = useTranslations();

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
      className={`${
        fillContainer
          ? 'w-full h-full'
          : `w-full max-w-lg md:max-w-xl lg:max-w-2xl mx-auto shadow-extruded ${
              isFullscreen
                ? 'h-full min-h-0 max-h-[68vh] md:max-h-[70vh]'
                : 'max-h-[56vh] md:max-h-[60vh]'
            } ${onClick ? 'hover:scale-[1.02] transition-transform duration-300' : ''}`
      } relative flex flex-col p-5 sm:p-9 rounded-[28px] sm:rounded-[32px] bg-bg-base overflow-hidden select-none ${
        onClick ? 'cursor-pointer' : ''
      }`}
      onClick={onClick}
    >
      {/* Decorative Circles */}
      <div className="absolute top-[-5%] right-[-5%] w-48 h-48 rounded-full bg-bg-base shadow-inset opacity-30 pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-64 h-64 rounded-full bg-bg-base shadow-extruded-sm opacity-20 pointer-events-none" />

      {/* Book Info Header - Clickable */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          router.push(`/card/library/detail?bookId=${book.id}`);
        }}
        className="relative z-10 flex gap-4 mb-4 cursor-pointer group hover:scale-[1.02] transition-transform duration-300 shrink-0"
      >
        <div className="relative w-16 h-24 sm:w-20 sm:h-28 flex-shrink-0 rounded-xl overflow-hidden shadow-extruded-sm">
          <img
            src={book.cover}
            alt={book.title}
            draggable={false}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex flex-col justify-center min-w-0">
          <h3 className="text-lg sm:text-xl font-bold text-fg-primary leading-tight mb-1 font-display group-hover:text-accent transition-colors line-clamp-2">
            {book.title}
          </h3>
          <p className="text-xs sm:text-sm text-fg-muted font-medium truncate">
            {book.author}{t('card.authorSuffix')}{book.translator ? `${t('card.translatorPrefix')}${book.translator}${t('card.translatorSuffix')}` : ''}
          </p>
          {book.publisher && (
            <div className="mt-2 flex gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded-full shadow-inset-sm bg-bg-base/50 text-fg-muted uppercase tracking-wider font-bold truncate">
                {book.publisher}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Quote Content */}
      <div className="relative z-10 flex-1 flex flex-col justify-center overflow-hidden min-h-0">
        {(chapter || page) && (
          <QuoteMetadata chapter={chapter} page={page} className="mb-3 shrink-0" />
        )}

        <div
          className={`relative ${
            isFullscreen
              ? 'overflow-y-auto custom-scrollbar max-h-[50vh] sm:max-h-[55vh]'
              : 'line-clamp-6 sm:line-clamp-7'
          }`}
        >
          <span className="absolute top-0 left-0 w-7 h-7 sm:w-8 sm:h-8">
            <Quote className="text-accent/60 rotate-180 w-5 h-5 sm:w-6 sm:h-6" />
          </span>
          <p className="text-base sm:text-xl text-fg-primary leading-relaxed font-body pl-7 sm:pl-10">
            {content}
          </p>
        </div>
      </div>

      {/* Bottom Glow */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-accent/20 to-transparent blur-sm" />

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(108, 99, 255, 0.2);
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
