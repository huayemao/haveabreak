'use client';

import { useTranslations } from 'next-intl';

interface QuoteMetadataProps {
  chapter?: string | null;
  page?: string | null;
  variant?: 'default' | 'spotlight';
  accentColor?: string;
  className?: string;
}

export default function QuoteMetadata({
  chapter,
  page,
  variant = 'default',
  accentColor,
  className = '',
}: QuoteMetadataProps) {
  const t = useTranslations();

  if (!chapter && !page) return null;

  const isSpotlight = variant === 'spotlight';
  const pageLabel = page ? `${t('card.pagePrefix')}${page}${t('card.pageSuffix')}` : null;

  if (isSpotlight) {
    return (
      <div
        style={accentColor ? { color: accentColor } : undefined}
        className={`flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-white/55 truncate ${className}`}
      >
        {chapter && <span className="truncate">{chapter}</span>}
        {chapter && pageLabel && <span className="opacity-45">·</span>}
        {pageLabel && <span className="shrink-0">{pageLabel}</span>}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-widest font-display text-accent/70 ${className}`}
    >
      {chapter && (
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-accent/30" />
          {chapter}
        </div>
      )}
      {pageLabel && (
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-accent/30" />
          {pageLabel}
        </div>
      )}
    </div>
  );
}
