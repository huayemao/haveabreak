'use client';

import React, { useState } from 'react';
import { useCleanBookCover } from '@haveabreak/card/utils/cleanCover';

interface BookCoverProps {
  src: string;
  alt: string;
  author?: string;
  /** Size classes for the cover slot, e.g. "w-16 h-24 sm:w-[76px] sm:h-[108px]" */
  className?: string;
  /** Rounding class applied only when the cover is a flat rectangle (not a 3D cutout silhouette) */
  roundedClassName?: string;
  /** Shadow class applied when rectangular */
  rectShadowClassName?: string;
  /** Shelf presentation aligns books flush on the shelf floor and adds realistic spine detail */
  variant?: 'default' | 'shelf';
  /** Render completely flat without drop shadows or borders */
  flat?: boolean;
}

export default function BookCover({
  src,
  alt,
  author,
  className = '',
  roundedClassName = 'rounded-lg',
  rectShadowClassName = 'shadow-[0_10px_22px_-4px_rgba(0,0,0,0.42)] ring-1 ring-black/15',
  variant = 'default',
  flat = false,
}: BookCoverProps) {
  const { src: displaySrc, isSilhouette } = useCleanBookCover(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [ratioInfo, setRatioInfo] = useState<{ src: string; ratio: number } | null>(null);

    const hasError = !displaySrc || failedSrc === displaySrc;
    const naturalRatio = ratioInfo?.src === displaySrc ? ratioInfo.ratio : null;

    const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        setRatioInfo({
          src: displaySrc,
          ratio: img.naturalHeight / img.naturalWidth,
        });
      }
    };

    if (variant === 'shelf') {
      if (hasError) {
        return (
          <div className={`relative flex items-end justify-center ${className}`}>
            <div
              className={`relative w-full aspect-[1/1.42] overflow-hidden ${roundedClassName} bg-gradient-to-br from-[#2B313D] via-[#212631] to-[#171B23] ring-1 ring-white/12 shadow-[0_12px_24px_-4px_rgba(0,0,0,0.72)] p-2.5 sm:p-3 flex flex-col justify-start`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-2.5"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0.18) 0px, rgba(0,0,0,0.38) 3px, rgba(255,255,255,0.06) 5px, transparent 10px)',
                }}
              />
              <span className="font-title text-xs sm:text-sm font-bold text-fg-primary leading-snug line-clamp-3 pl-1">
                {alt}
              </span>
              {author && (
                <span className="mt-1 text-[10px] text-fg-muted truncate pl-1">
                  {author}
                </span>
              )}
            </div>
          </div>
        );
      }

      if (isSilhouette) {
        return (
          <div className={`relative flex items-end justify-center ${className}`}>
            <img
              src={displaySrc}
              alt={alt}
              draggable={false}
              onLoad={handleLoad}
              onError={() => setFailedSrc(displaySrc)}
              className="max-w-full max-h-full w-auto h-auto object-contain object-bottom drop-shadow-[0_12px_20px_rgba(0,0,0,0.68)] select-none"
            />
          </div>
        );
      }

      // Preserve natural book cover proportions when within upright book range (1.18..1.48),
      // clamping extreme landscape/tall ratios so every book stands upright on the shelf floor.
      const aspectClass =
        naturalRatio === null
          ? 'aspect-[1/1.42]'
          : naturalRatio < 1.18
            ? 'aspect-[1/1.38]'
            : naturalRatio > 1.5
              ? 'aspect-[1/1.48]'
              : '';

      return (
        <div className={`relative flex items-end justify-center ${className}`}>
          <div
            className={`relative w-full max-h-full overflow-hidden ${aspectClass} ${roundedClassName} ${rectShadowClassName}`}
          >
            <img
              src={displaySrc}
              alt={alt}
              draggable={false}
              onLoad={handleLoad}
              onError={() => setFailedSrc(displaySrc)}
              className={`block w-full select-none ${aspectClass ? 'h-full object-cover' : 'h-auto max-h-full object-contain'
                }`}
            />
            {/* Subtle physical book spine groove & top paper edge highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-2.5"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.05) 1.5px, rgba(0,0,0,0.30) 3.5px, rgba(255,255,255,0.08) 5.5px, transparent 9px)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_0_0_1px_rgba(0,0,0,0.18)]"
            />
          </div>
        </div>
      );
    }

    if (isSilhouette && !hasError) {
      return (
        <div className={`relative flex items-center justify-center ${className}`}>
          <img
            src={displaySrc}
            alt={alt}
            draggable={false}
            onError={() => setFailedSrc(displaySrc)}
            className={`max-w-full max-h-full w-auto h-full object-contain select-none ${
              flat ? '' : 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.42)]'
            }`}
          />
        </div>
      );
    }

    return (
      <div
        className={`relative overflow-hidden ${roundedClassName} ${flat ? '' : rectShadowClassName} ${className}`}
      >
        {!hasError ? (
          <img
            src={displaySrc}
            alt={alt}
            draggable={false}
            onError={() => setFailedSrc(displaySrc)}
            className="w-full h-full object-cover select-none"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#2B313D] to-[#171B23] p-2 flex items-center justify-center text-center">
            <span className="font-title text-xs font-bold text-fg-primary line-clamp-3">
              {alt}
            </span>
          </div>
        )}
      </div>
    );
  }
