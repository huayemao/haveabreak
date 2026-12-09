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
const DESKTOP_BREAKPOINT = 1100;
const ULTRAWIDE_BREAKPOINT = 1540;
const MIN_LOOP_SLIDES_STACK = 8;
const MIN_LOOP_SLIDES_FAN = 10;
const SWIPER_MODULES = [EffectCreative, Keyboard, Mousewheel];
const KEYBOARD_CONFIG = { enabled: true };
const MOUSEWHEEL_CONFIG = { forceToAxis: true };

type ViewportTier = "mobile" | "medium" | "wide" | "ultrawide";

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
  /** "stack" (default): compact upright 3-card stack; "fan": 3D perspective rotated fan array on wide screens */
  variant?: "stack" | "fan";
  sideScale?: number;
  sideOffsetPct?: { mobile: number; desktop: number };
  className?: string;
  stageClassName?: string;
  swiperClassName?: string;
  slideClassName?: string;
  showControls?: boolean;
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

interface FanKeyframe {
  xPct: number;
  zPx: number;
  rotY: number;
  scale: number;
  dim: number;
  opacity: number;
}

const FAN_KEYFRAMES_5: [FanKeyframe, FanKeyframe, FanKeyframe, FanKeyframe] = [
  { xPct: 0, zPx: 0, rotY: 0, scale: 1, dim: 0, opacity: 1 },
  { xPct: 105, zPx: -85, rotY: 18, scale: 0.88, dim: 0.22, opacity: 1 },
  { xPct: 190, zPx: -185, rotY: 26, scale: 0.78, dim: 0.44, opacity: 1 },
  { xPct: 246, zPx: -275, rotY: 32, scale: 0.7, dim: 0.65, opacity: 0 },
];

const FAN_KEYFRAMES_3: Record<
  ViewportTier,
  [FanKeyframe, FanKeyframe, FanKeyframe]
> = {
  ultrawide: [
    { xPct: 0, zPx: 0, rotY: 0, scale: 1, dim: 0, opacity: 1 },
    { xPct: 108, zPx: -85, rotY: 18, scale: 0.89, dim: 0.22, opacity: 1 },
    { xPct: 176, zPx: -185, rotY: 26, scale: 0.78, dim: 0.58, opacity: 0 },
  ],
  wide: [
    { xPct: 0, zPx: 0, rotY: 0, scale: 1, dim: 0, opacity: 1 },
    { xPct: 105, zPx: -85, rotY: 18, scale: 0.88, dim: 0.22, opacity: 1 },
    { xPct: 168, zPx: -185, rotY: 26, scale: 0.78, dim: 0.58, opacity: 0 },
  ],
  medium: [
    { xPct: 0, zPx: 0, rotY: 0, scale: 1, dim: 0, opacity: 1 },
    { xPct: 96, zPx: -80, rotY: 17, scale: 0.86, dim: 0.24, opacity: 1 },
    { xPct: 150, zPx: -170, rotY: 25, scale: 0.76, dim: 0.58, opacity: 0 },
  ],
  mobile: [
    { xPct: 0, zPx: 0, rotY: 0, scale: 1, dim: 0, opacity: 1 },
    { xPct: 18, zPx: -40, rotY: 8, scale: 0.86, dim: 0.26, opacity: 1 },
    { xPct: 24, zPx: -85, rotY: 12, scale: 0.76, dim: 0.58, opacity: 0 },
  ],
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Symmetric upright 3D curved gallery stage (CoverFlow / VisionOS style):
 * - Translates each slide to the shared center (`baseX`) BEFORE applying `perspective(1300px)`
 *   so left and right wings share the exact same central vanishing point (100% mirror-symmetric).
 * - Keeps visible cards 100% opaque (zero X-ray bleed-through) and uses a dark scrim overlay
 *   for smooth atmospheric depth recession.
 */
function applyFanArrayTransforms(
  swiper: SwiperType,
  tier: ViewportTier,
  showOuterWings: boolean,
) {
  const slides = swiper.slides;
  if (!slides) return;

  const useFive = showOuterWings && tier !== "mobile";
  const cutoff = useFive ? 2.95 : 1.95;
  const baseZ = slides.length * 100 + 300;

  for (let i = 0; i < slides.length; i += 1) {
    const slideEl = slides[i] as HTMLElement & {
      progress?: number;
      swiperSlideOffset?: number;
    };
    const p = slideEl.progress ?? 0;
    const absP = Math.abs(p);
    const offset = slideEl.swiperSlideOffset ?? 0;
    const baseX = swiper.params.cssMode ? -offset - swiper.translate : -offset;
    const dimEl = slideEl.querySelector<HTMLElement>("[data-stack-dim]");

    slideEl.style.transformOrigin = "center center";

    if (absP >= cutoff) {
      slideEl.style.visibility = "hidden";
      slideEl.style.opacity = "0";
      slideEl.style.pointerEvents = "none";
      slideEl.style.zIndex = "1";
      continue;
    }

    slideEl.style.visibility = "visible";
    slideEl.style.zIndex = String(baseZ - Math.round(absP * 100));

    let k0: FanKeyframe;
    let k1: FanKeyframe;
    let t: number;

    if (useFive) {
      const frames = FAN_KEYFRAMES_5;
      if (absP <= 1) {
        k0 = frames[0];
        k1 = frames[1];
        t = absP;
      } else if (absP <= 2) {
        k0 = frames[1];
        k1 = frames[2];
        t = absP - 1;
      } else {
        k0 = frames[2];
        k1 = frames[3];
        t = Math.min(1, (absP - 2) / 0.95);
      }
    } else {
      const frames = FAN_KEYFRAMES_3[tier];
      if (absP <= 1) {
        k0 = frames[0];
        k1 = frames[1];
        t = absP;
      } else {
        k0 = frames[1];
        k1 = frames[2];
        t = Math.min(1, (absP - 1) / 0.95);
      }
    }

    // Convex 3D carousel depth: closer to center = closer to viewer (+Z), outer edges recede (-Z)
    // Left slide (p > 0, dirX = -1) -> rotateY(-rotY): inner-right edge forward, outer-left edge back
    // Right slide (p < 0, dirX = +1) -> rotateY(+rotY): inner-left edge forward, outer-right edge back
    const dirX = p === 0 ? 0 : p > 0 ? -1 : 1;
    const glideArc =
      tier === "mobile" && absP <= 1 ? Math.sin(absP * Math.PI) * 5 : 0;

    const xPct = dirX * (lerp(k0.xPct, k1.xPct, t) + glideArc);
    const zPx = lerp(k0.zPx, k1.zPx, t);
    const rotY = dirX * lerp(k0.rotY, k1.rotY, t);
    const scale = lerp(k0.scale, k1.scale, t);
    const dim = Math.max(0, lerp(k0.dim, k1.dim, t));
    const opacity = Math.max(0, lerp(k0.opacity, k1.opacity, t));

    if (dimEl) {
      dimEl.style.opacity = dim.toFixed(3);
    }

    slideEl.style.pointerEvents =
      absP <= (useFive ? 2.15 : 1.15) ? "auto" : "none";
    slideEl.style.opacity = opacity.toFixed(3);
    slideEl.style.transform = `translateX(${baseX}px) perspective(1300px) translate3d(${xPct.toFixed(2)}%, 0px, ${zPx.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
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
    variant = "stack",
    sideScale = 0.84,
    sideOffsetPct = { mobile: 18, desktop: 19.5 },
    className = "",
    stageClassName = "",
    swiperClassName = "",
    slideClassName = "",
    showControls = true,
    controlsClassName = "",
    prevLabel = "Previous",
    nextLabel = "Next",
    extraControls,
    onActiveIndexChange,
  }: StackCardProps<T>,
  ref: React.ForwardedRef<StackCardHandle>,
) {
  const swiperRef = useRef<SwiperType | null>(null);

  const [viewportTier, setViewportTier] = useState<ViewportTier>(() => {
    if (typeof window === "undefined") return "wide";
    const w = window.innerWidth;
    if (w < MOBILE_BREAKPOINT) return "mobile";
    if (w < DESKTOP_BREAKPOINT) return "medium";
    if (w < ULTRAWIDE_BREAKPOINT) return "wide";
    return "ultrawide";
  });

  useEffect(() => {
    const checkTier = () => {
      const w = window.innerWidth;
      const next: ViewportTier =
        w < MOBILE_BREAKPOINT
          ? "mobile"
          : w < DESKTOP_BREAKPOINT
            ? "medium"
            : w < ULTRAWIDE_BREAKPOINT
              ? "wide"
              : "ultrawide";
      setViewportTier((prev) => (prev !== next ? next : prev));
    };
    checkTier();
    window.addEventListener("resize", checkTier, { passive: true });
    return () => window.removeEventListener("resize", checkTier);
  }, []);

  const isMobile = viewportTier === "mobile";
  const isFan = variant === "fan";
  const showOuterWings = isFan && viewportTier === "ultrawide" && items.length >= 5;
  const minLoopSlides = showOuterWings ? MIN_LOOP_SLIDES_FAN : MIN_LOOP_SLIDES_STACK;

  const shouldLoop = loop && items.length >= 2;
  const activeShiftPct = isMobile
    ? sideOffsetPct.mobile
    : sideOffsetPct.desktop;

  // Repeat small decks into a virtual ring so Swiper loop always has enough slides
  // on both left and right wings without gaps.
  const displayItems = useMemo<DisplayEntry<T>[]>(() => {
    if (items.length === 0) return [];
    const repeatCount =
      shouldLoop && items.length < minLoopSlides
        ? Math.ceil(minLoopSlides / items.length)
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
  }, [items, getItemKey, shouldLoop, minLoopSlides]);

  const deckSignature = useMemo(() => {
    const keys = items.map((item, idx) => getItemKey(item, idx)).join("|");
    return `${variant}:${viewportTier}:${shouldLoop ? "L" : "S"}:${resetKey ?? ""}:${keys}`;
  }, [items, getItemKey, variant, viewportTier, shouldLoop, resetKey]);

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
      limitProgress: showOuterWings ? 3 : 2,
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
    [activeShiftPct, sideScale, showOuterWings],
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
      if (isFan) {
        applyFanArrayTransforms(swiper, viewportTier, showOuterWings);
      } else {
        applyDepthStackTransforms(swiper, sideScale, activeShiftPct);
      }
    },
    [isFan, viewportTier, showOuterWings, sideScale, activeShiftPct],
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
    if (Math.abs(p) > 0.45) {
      e.stopPropagation();
      const steps = Math.round(p);
      if (steps === 1) {
        swiper.slidePrev();
      } else if (steps === -1) {
        swiper.slideNext();
      } else if (steps !== 0) {
        swiper.slideTo(swiper.activeIndex - steps);
      }
    }
  }, []);

  if (items.length === 0) {
    return null;
  }

  const totalDisplay = displayItems.length;
  const mountRadius = showOuterWings ? 3 : 2;

  return (
    <div className={`flex flex-col items-center gap-9 sm:gap-11 w-full ${className}`}>
      <div
        className={`relative w-full flex items-center justify-center px-4 ${stageClassName}`}
      >
        <Swiper
          key={deckSignature}
          effect="creative"
          centeredSlides={true}
          loopAdditionalSlides={showOuterWings ? 4 : 3}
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
                    className={`relative w-full h-full ${isFront ? "" : "pointer-events-none"
                      }`}
                  >
                    {renderItem(entry.item, {
                      index: entry.originalIndex,
                      isFront,
                    })}
                    {isFan && (
                      <div
                        data-stack-dim=""
                        aria-hidden="true"
                        style={{ opacity: isFront ? 0 : 0.28 }}
                        className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] bg-[#0B0D12]"
                      />
                    )}
                  </div>
                ) : null}
              </SwiperSlide>
            );
          })}
        </Swiper>
      </div>

      {showControls && (
        <div
          className={`shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-full bg-bg-base shadow-extruded-sm border border-white/[0.04] z-20 ${controlsClassName}`}
        >
          <button
            type="button"
            onClick={goPrev}
            disabled={items.length <= 1}
            aria-label={prevLabel}
            title={prevLabel}
            className="w-8 h-8 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="min-w-[52px] px-1 text-center font-mono text-[11px] tracking-[0.14em] text-fg-muted">
            <span className="font-semibold text-fg-primary">
              {String(realActiveIndex + 1).padStart(
                Math.max(2, String(items.length).length),
                "0",
              )}
            </span>
            <span className="mx-1 opacity-35">/</span>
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
            className="w-8 h-8 rounded-full bg-bg-base text-fg-muted hover:text-fg-primary shadow-extruded-sm active:shadow-inset flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {extraControls && (
            <>
              <div className="w-px h-4 bg-fg-muted/15 mx-0.5" />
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
