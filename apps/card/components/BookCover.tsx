'use client';

import React from 'react';
import { useCleanBookCover } from '@haveabreak/card/utils/cleanCover';

interface BookCoverProps {
  src: string;
  alt: string;
  /** Size classes for the cover slot, e.g. "w-16 h-24 sm:w-[76px] sm:h-[108px]" */
  className?: string;
  /** Rounding class applied only when the cover is a flat rectangle (not a 3D cutout silhouette) */
  roundedClassName?: string;
  /** Shadow class applied when rectangular */
  rectShadowClassName?: string;
}

export default function BookCover({
  src,
  alt,
  className = '',
  roundedClassName = 'rounded-lg',
  rectShadowClassName = 'shadow-[0_10px_22px_-4px_rgba(0,0,0,0.42)] ring-1 ring-black/15',
}: BookCoverProps) {
  const { src: displaySrc, isSilhouette } = useCleanBookCover(src);

  if (isSilhouette) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <img
          src={displaySrc}
          alt={alt}
          draggable={false}
          className="max-w-full max-h-full w-auto h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.42)] select-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${roundedClassName} ${rectShadowClassName} ${className}`}
    >
      <img
        src={displaySrc}
        alt={alt}
        draggable={false}
        className="w-full h-full object-cover select-none"
      />
    </div>
  );
}
