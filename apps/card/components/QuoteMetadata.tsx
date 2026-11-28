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

  return (
    <div
      className={`flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-widest font-display ${
        isSpotlight ? 'text-white/75' : 'text-accent/70'
      } ${className}`}
    >
      {chapter && (
        <div className="flex items-center gap-1.5">
          <span
            style={isSpotlight && accentColor ? { backgroundColor: accentColor } : undefined}
            className={`w-1.5 h-1.5 rounded-full ${
              isSpotlight ? 'bg-white/75' : 'bg-accent/30'
            }`}
          />
          {chapter}
        </div>
      )}
      {page && (
        <div className="flex items-center gap-1.5">
          <span
            style={isSpotlight && accentColor ? { backgroundColor: accentColor } : undefined}
            className={`w-1.5 h-1.5 rounded-full ${
              isSpotlight ? 'bg-white/75' : 'bg-accent/30'
            }`}
          />
          {t('card.pagePrefix')}
          {page}
          {t('card.pageSuffix')}
        </div>
      )}
    </div>
  );
}
