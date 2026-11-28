"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { EffectCreative, Keyboard, Mousewheel } from "swiper/modules";
import type { Swiper as SwiperType } from "swiper";

import "swiper/css";
import "swiper/css/effect-creative";

const MOBILE_BREAKPOINT = 768;
const MIN_LOOP_SLIDES = 8;
const SWIPER_MODULES = [EffectCreative, Keyboard, Mousewheel];
const KEYBOARD_CONFIG = { enabled: true };
const MOUSEWHEEL_CONFIG = { forceToAxis: true };

export interface StackCardHandle {
  next: () => void;
  prev: () => void;
  slideTo: (index: number) => void;
}

export interface StackCardRenderState {
  index: number;
  isFront: boolean;
}

export interface StackCardProps<T> {
  items: T[];
  getItemKey: (item: T, index: number) => string;
  renderItem: (item: T, state: StackCardRenderState) => React.ReactNode;
  resetKey?: string | number;
  loop?: boolean;
  sideScale?: number;
  sideOffsetPct?: { mobile: number; desktop: number };
  className?: string;
  stageClassName?: string;
  swiperClassName?: string;
  slideClassName?: string;
  showControls?: boolean;
  controlsVariant?: "light" | "dark";
  controlsClassName?: string;
  prevLabel?: string;
  nextLabel?: string;
  extraControls?: React.ReactNode;
  onActiveIndexChange?: (index: number) => void;
}

/**
 * Applies a crisp, upright (zero-tilt) near-large / far-small depth stack:
 * - Center card (progress = 0): scale(1), opacity 1, highest z-index
 * - Left (progress = +1) & Right (progress = -1): scale(sideScale), upright, peeking symmetrically
 * - Beyond ±1: tucks inward behind ±1 while shrinking and fading to 0, hidden at >= 1.98
 */
function applyDepthStackTransforms(
  swiper: SwiperType,
  sideScale: number,
  sideShiftPct: number,
) {
  const slides = swiper.slides;
  if (!slides) return;

  const baseZ = slides.length * 10 + 20;

  for (let i = 0; i < slides.length; i += 1) {
    const slideEl = slides[i] as HTMLElement & {
      progress?: number;
      swiperSlideOffset?: number;
    };
    const p = slideEl.progress ?? 0;
    const absP = Math.abs(p);
    const offset = slideEl.swiperSlideOffset ?? 0;
    const baseX = swiper.params.cssMode ? -offset - swiper.translate : -offset;

    slideEl.style.transformOrigin = "center center";

    if (absP >= 1.98) {
      slideEl.style.visibility = "hidden";
      slideEl.style.opacity = "0";
      slideEl.style.pointerEvents = "none";
      slideEl.style.zIndex = "1";
      continue;
    }

    slideEl.style.visibility = "visible";
    slideEl.style.zIndex = String(baseZ - Math.round(absP * 10));

    let shiftPct = 0;
    let scale = 1;
    let opacity = 1;

    if (absP <= 1) {
      // Subtle outward glide arc mid-swipe so swapping cards step cleanly past each other
      const glideArc = Math.sin(absP * Math.PI) * 6;
      const dir = p === 0 ? 0 : p > 0 ? -1 : 1;
      shiftPct = -p * sideShiftPct + dir * glideArc;
      scale = 1 - (1 - sideScale) * absP;
      opacity = 1 - 0.1 * absP;
      slideEl.style.pointerEvents = "auto";
    } else {
      // 1 < absP < 1.98: tuck smoothly behind the ±1 card and fade out
      const t = absP - 1;
      const dir = p > 0 ? -1 : 1;
      shiftPct = dir * sideShiftPct * (1 - 0.3 * t);
      scale = sideScale - 0.1 * t;
      opacity = Math.max(0, 0.9 * (1 - t / 0.95));
      slideEl.style.pointerEvents = "none";
    }

    slideEl.style.opacity = String(opacity);
    slideEl.style.transform = `translate3d(calc(${baseX}px + (${shiftPct}%)), 0px, 0px) scale(${scale})`;
  }
}

interface DisplayEntry<T> {
  item: T;
  originalIndex: number;
  renderKey: string;
}

function StackCardInner<T>(
  {
    items,
    getItemKey,
    renderItem,
    resetKey,
    loop = true,
    sideScale = 0.84,
    sideOffsetPct = { mobile: 18, desktop: 19.5 },
    className = "",
    stageClassName = "",
    swiperClassName = "",
    slideClassName = "",
    showControls = true,
    controlsVariant = "light",
    controlsClassName = "",
    prevLabel = "Previous",
    nextLabel = "Next",
    extraControls,
    onActiveIndexChange,
  }: StackCardProps<T>,
  ref: React.ForwardedRef<StackCardHandle>,
) {
  const swiperRef = useRef<SwiperType | null>(null);

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.innerWidth < MOBILE_BREAKPOINT
      : false,
  );

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile((prev) => (prev !== mobile ? mobile : prev));
    };
    checkMobile();
    window.addEventListener("resize", checkMobile, { passive: true });
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const shouldLoop = loop && items.length >= 2;
  const activeShiftPct = isMobile
    ? sideOffsetPct.mobile
    : sideOffsetPct.desktop;

  // Repeat small decks (2..7 items) into a virtual ring >= 8 slides so Swiper loop
  // always has enough slides on both left and right stacks without gaps.
  const displayItems = useMemo<DisplayEntry<T>[]>(() => {
    if (items.length === 0) return [];
    const repeatCount =
      shouldLoop && items.length < MIN_LOOP_SLIDES
        ? Math.ceil(MIN_LOOP_SLIDES / items.length)
        : 1;

    const result: DisplayEntry<T>[] = [];
    for (let copy = 0; copy < repeatCount; copy += 1) {
      for (let idx = 0; idx < items.length; idx += 1) {
        const baseKey = getItemKey(items[idx], idx);
        result.push({
          item: items[idx],
          originalIndex: idx,
          renderKey: repeatCount > 1 ? `${baseKey}__rep_${copy}` : baseKey,
        });
      }
    }
    return result;
  }, [items, getItemKey, shouldLoop]);

  const deckSignature = useMemo(() => {
    const keys = items.map((item, idx) => getItemKey(item, idx)).join("|");
    return `${isMobile ? "m" : "d"}:${shouldLoop ? "L" : "S"}:${resetKey ?? ""}:${keys}`;
  }, [items, getItemKey, isMobile, shouldLoop, resetKey]);

  const [indexState, setIndexState] = useState<{
    sig: string;
    displayIdx: number;
  }>({
    sig: deckSignature,
    displayIdx: 0,
  });

  const displayActiveIndex =
    indexState.sig === deckSignature ? indexState.displayIdx : 0;
  const realActiveIndex =
    items.length > 0 ? displayActiveIndex % items.length : 0;

  useEffect(() => {
    onActiveIndexChange?.(realActiveIndex);
  }, [realActiveIndex, onActiveIndexChange]);

  const creativeEffectConfig = useMemo(
    () => ({
      limitProgress: 2,
      perspective: false,
      prev: {
        translate: [`-${activeShiftPct}%`, 0, 0] as [string, number, number],
        rotate: [0, 0, 0] as [number, number, number],
        scale: sideScale,
        opacity: 0.9,
      },
      next: {
        translate: [`${activeShiftPct}%`, 0, 0] as [string, number, number],
        rotate: [0, 0, 0] as [number, number, number],
        scale: sideScale,
        opacity: 0.9,
      },
    }),
    [activeShiftPct, sideScale],
  );

  const goNext = useCallback(() => {
    swiperRef.current?.slideNext();
  }, []);

  const goPrev = useCallback(() => {
    swiperRef.current?.slidePrev();
  }, []);

  const slideTo = useCallback(
    (targetIndex: number) => {
      const swiper = swiperRef.current;
      if (!swiper || swiper.destroyed || items.length === 0) return;
      const normalized =
        ((targetIndex % items.length) + items.length) % items.length;
      if (shouldLoop) {
        swiper.slideToLoop(normalized);
      } else {
        swiper.slideTo(normalized);
      }
    },
    [items.length, shouldLoop],
  );

  useImperativeHandle(
    ref,
    () => ({
      next: goNext,
      prev: goPrev,
      slideTo,
    }),
    [goNext, goPrev, slideTo],
  );

  const syncTransforms = useCallback(
    (swiper: SwiperType) => {
      applyDepthStackTransforms(swiper, sideScale, activeShiftPct);
    },
    [sideScale, activeShiftPct],
  );

  const handleSwiperInit = useCallback(
    (swiper: SwiperType) => {
      swiperRef.current = swiper;
      syncTransforms(swiper);
    },
    [syncTransforms],
  );

  const handleSlideChange = useCallback(
    (swiper: SwiperType) => {
      setIndexState({
        sig: deckSignature,
        displayIdx: swiper.realIndex,
      });
      syncTransforms(swiper);
    },
    [deckSignature, syncTransforms],
  );

  const handleSlideClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const swiper = swiperRef.current;
    if (!swiper || swiper.destroyed) return;
    const slideEl = e.currentTarget as HTMLElement & { progress?: number };
    const p = slideEl.progress ?? 0;
    if (p > 0.45) {
      e.stopPropagation();
      swiper.slidePrev();
    } else if (p < -0.45) {
      e.stopPropagation();
      swiper.slideNext();
    }
  }, []);

  if (items.length === 0) {
    return null;
  }

  const totalDisplay = displayItems.length;
  const mountRadius = 2;

  return (
    <div className={`flex flex-col items-center gap-9 sm:gap-11 w-full ${className}`}>
      <div
        className={`relative w-full flex items-center justify-center px-4 ${stageClassName}`}
      >
        <Swiper
          key={deckSignature}
          effect="creative"
          centeredSlides={true}
          loopAdditionalSlides={3}
          speed={380}
          grabCursor={items.length > 1}
          allowTouchMove={items.length > 1}
          modules={SWIPER_MODULES}
          keyboard={KEYBOARD_CONFIG}
          mousewheel={MOUSEWHEEL_CONFIG}
          loop={shouldLoop}
          rewind={!shouldLoop && items.length > 1}
          creativeEffect={creativeEffectConfig}
          onSwiper={handleSwiperInit}
          onProgress={syncTransforms}
          onSetTranslate={syncTransforms}
          onResize={syncTransforms}
          onSlideChange={handleSlideChange}
          className={`!overflow-visible !touch-none ${swiperClassName}`}
        >
          {displayItems.map((entry, displayIdx) => {
            const rawDiff = Math.abs(displayIdx - displayActiveIndex);
            const dist = shouldLoop
              ? Math.min(rawDiff, totalDisplay - rawDiff)
              : rawDiff;
            const isNear = dist <= mountRadius;
            const isFront = displayIdx === displayActiveIndex;

            return (
              <SwiperSlide
                key={entry.renderKey}
                onClick={handleSlideClick}
                className={slideClassName}
              >
                {isNear ? (
                  <div
                    className={`w-full h-full ${
                      isFront ? "" : "pointer-events-none"
                    }`}
                  >
                    {renderItem(entry.item, {
                      index: entry.originalIndex,
                      isFront,
                    })}
                  </div>
                ) : null}
              </SwiperSlide>
            );
          })}
        </Swiper>
      </div>

      {showControls && (
        <div
          className={`shrink-0 flex items-center justify-center gap-3 z-20 ${controlsClassName}`}
        >
          <button
            type="button"
            onClick={goPrev}
            disabled={items.length <= 1}
            aria-label={prevLabel}
            title={prevLabel}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer ${
              controlsVariant === "dark"
                ? "bg-white/10 hover:bg-white/18 border border-white/15 text-white/90 shadow-[0_6px_16px_rgba(0,0,0,0.35)] backdrop-blur-md"
                : "bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset border border-white/20 text-fg-primary"
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            className={`min-w-[72px] text-center font-mono text-xs tracking-[0.2em] ${
              controlsVariant === "dark" ? "text-white/55" : "text-fg-muted"
            }`}
          >
            <span
              className={`font-semibold ${
                controlsVariant === "dark" ? "text-white/95" : "text-fg-primary"
              }`}
            >
              {String(realActiveIndex + 1).padStart(
                Math.max(2, String(items.length).length),
                "0",
              )}
            </span>
            <span className="mx-1.5 opacity-40">/</span>
            <span>
              {String(items.length).padStart(
                Math.max(2, String(items.length).length),
                "0",
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={items.length <= 1}
            aria-label={nextLabel}
            title={nextLabel}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer ${
              controlsVariant === "dark"
                ? "bg-white/10 hover:bg-white/18 border border-white/15 text-white/90 shadow-[0_6px_16px_rgba(0,0,0,0.35)] backdrop-blur-md"
                : "bg-muted/40 hover:bg-muted/70 shadow-extruded-sm active:shadow-inset border border-white/20 text-fg-primary"
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {extraControls && (
            <>
              <div
                className={`w-px h-4 mx-0.5 ${
                  controlsVariant === "dark" ? "bg-white/20" : "bg-fg-muted/20"
                }`}
              />
              {extraControls}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const StackCard = forwardRef(StackCardInner) as <T>(
  props: StackCardProps<T> & { ref?: React.ForwardedRef<StackCardHandle> },
) => React.ReactElement | null;

export default StackCard;
