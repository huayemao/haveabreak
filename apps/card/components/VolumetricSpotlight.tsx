'use client';

import React, { useEffect, useId, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

export type VintageLampStyle = 'banker' | 'pleated' | 'bauhaus' | 'enamel';

export const LAMP_STORAGE_KEY = 'card_vintage_lamp_style_v1';
export const LAMP_ON_STORAGE_KEY = 'card_vintage_lamp_on_v1';

export const VINTAGE_LAMP_OPTIONS: {
  id: VintageLampStyle;
  labelZh: string;
  labelEn: string;
}[] = [
  { id: 'banker', labelZh: '绿罩银行家', labelEn: "Banker's Emerald" },
  { id: 'pleated', labelZh: '百褶玻璃灯', labelEn: 'Pleated Opal' },
  { id: 'bauhaus', labelZh: '包豪斯层叠', labelEn: 'Bauhaus Tiered' },
  { id: 'enamel', labelZh: '复古搪瓷罩', labelEn: 'Vintage Enamel' },
];

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  twinkleSpeed: number;
}

export interface VolumetricSpotlightProps {
  isOn?: boolean;
  lampStyle?: VintageLampStyle;
  accentGlow?: string;
  trackKey?: string | number;
  /**
   * Element the lamp should hang just above. The suspension cord auto-lengthens so the
   * shade's bottom rim sits `anchorGap` px above this element's top edge.
   */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Optional descendant selector inside `anchorRef` to measure instead (e.g. the visible card body). */
  anchorSelector?: string;
  /** Gap in px between the shade's light-emitting rim and the anchor's top edge. */
  anchorGap?: number;
}

const DUST_COUNT = 20;
const MIN_CORD_PX = 10;
const DEFAULT_CORD_PX = 18;
/** Pivot-to-rim distance of the original short-cord lamp; used to keep sway displacement natural. */
const REFERENCE_SWING_RADIUS = 48;
const ANCHOR_MEASURE_INTERVAL_MS = 160;

function createDustMotes(): DustMote[] {
  const list: DustMote[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    list.push({
      x: 0.28 + Math.random() * 0.44,
      y: 0.04 + Math.random() * 0.42,
      vx: (Math.random() - 0.5) * 0.00012,
      vy: -0.00005 - Math.random() * 0.00011,
      radius: 0.6 + Math.random() * 1.1,
      alpha: 0.22 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.6 + Math.random() * 1.2,
    });
  }
  return list;
}

const LAMP_OPTICS: Record<
  VintageLampStyle,
  { openingHalfRatio: number; rimYRatio: number }
> = {
  banker: { openingHalfRatio: 0.30, rimYRatio: 0.73 },
  pleated: { openingHalfRatio: 0.28, rimYRatio: 0.71 },
  bauhaus: { openingHalfRatio: 0.20, rimYRatio: 0.75 },
  enamel: { openingHalfRatio: 0.33, rimYRatio: 0.70 },
};

/**
 * Exquisitely crafted SVG Vintage Pendant Lamp Shade (4 distinct historical designs).
 * Rendered both on the stage ceiling cord and as miniature previews inside the switcher menu.
 */
export function VintageLampShadeSvg({
  style,
  isOn = true,
  className = 'w-16 h-10',
}: {
  style: VintageLampStyle;
  isOn?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  if (style === 'banker') {
    const glassId = `banker-glass-${uid}`;
    const capId = `pewter-cap-${uid}`;
    // 1920s Library Banker's Cased Emerald-Jade Glass Shade with Brushed Pewter Collar
    return (
      <svg viewBox="0 0 80 44" fill="none" className={className}>
        <defs>
          <linearGradient id={glassId} x1="0" y1="0" x2="80" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isOn ? '#1B5E44' : '#16382B'} />
            <stop offset="38%" stopColor={isOn ? '#2E8563' : '#1E4B3A'} />
            <stop offset="72%" stopColor={isOn ? '#1D6449' : '#153629'} />
            <stop offset="100%" stopColor="#0E2A1F" />
          </linearGradient>
          <linearGradient id={capId} x1="28" y1="0" x2="52" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B4250" />
            <stop offset="45%" stopColor="#8E98AA" />
            <stop offset="100%" stopColor="#2B313D" />
          </linearGradient>
        </defs>
        {/* Finial & stepped gallery collar */}
        <rect x="36" y="2" width="8" height="5" rx="1.5" fill={`url(#${capId})`} />
        <path d="M29 7H51L54 12H26L29 7Z" fill={`url(#${capId})`} />
        {/* Stepped Emerald Cased-Glass Shade */}
        <path
          d="M24 12H56L68 31C68.8 32.3 67.9 34 66.3 34H13.7C12.1 34 11.2 32.3 12 31L24 12Z"
          fill={`url(#${glassId})`}
          stroke={isOn ? 'rgba(167, 243, 208, 0.35)' : 'rgba(255,255,255,0.1)'}
          strokeWidth="0.9"
        />
        {/* Specular glass reflection streak */}
        <path
          d="M28 14L20 31"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Porcelain white inner liner glow at bottom opening */}
        <ellipse
          cx="40"
          cy="34"
          rx="26"
          ry="3.2"
          fill={isOn ? '#F8FAFC' : '#262C36'}
          opacity={isOn ? 0.92 : 0.6}
        />
      </svg>
    );
  }

  if (style === 'pleated') {
    const opalId = `opal-shade-${uid}`;
    // French Vintage Fluted Pleated Milk-Glass Bell Shade
    return (
      <svg viewBox="0 0 80 44" fill="none" className={className}>
        <defs>
          <linearGradient id={opalId} x1="40" y1="10" x2="40" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isOn ? '#E8ECF2' : '#4A5262'} />
            <stop offset="65%" stopColor={isOn ? '#CBD4E1' : '#343B48'} />
            <stop offset="100%" stopColor={isOn ? '#F8FAFC' : '#282E3A'} />
          </linearGradient>
        </defs>
        {/* Antique dark-pewter gallery crown */}
        <path d="M35 2H45V7H35V2Z" fill="#525B6C" />
        <path d="M30 7C30 5.5 50 5.5 50 7L52 11H28L30 7Z" fill="#687387" />
        {/* Scalloped pleated milk-glass umbrella */}
        <path
          d="M28 11H52L69 31C65 34.5 59 34.5 55 32C51 34.8 45 34.8 40 32.2C35 34.8 29 34.8 25 32C21 34.5 15 34.5 11 31L28 11Z"
          fill={`url(#${opalId})`}
          stroke={isOn ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)'}
          strokeWidth="0.8"
        />
        {/* Delicate pleat ribs */}
        <path
          d="M33 11L25 32M37.5 11L34 33M42.5 11L46 33M47 11L55 32"
          stroke={isOn ? 'rgba(100,116,139,0.35)' : 'rgba(15,23,42,0.45)'}
          strokeWidth="0.9"
        />
        {isOn && (
          <ellipse cx="40" cy="34.5" rx="18" ry="2.5" fill="#FFFFFF" opacity="0.85" />
        )}
      </svg>
    );
  }

  if (style === 'bauhaus') {
    const phId = `ph-metal-${uid}`;
    // Danish PH-Inspired 3-Tier Concentric Louver Pendant
    return (
      <svg viewBox="0 0 80 44" fill="none" className={className}>
        <defs>
          <linearGradient id={phId} x1="10" y1="0" x2="70" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2A303D" />
            <stop offset="35%" stopColor="#6E788C" />
            <stop offset="55%" stopColor="#8A95AA" />
            <stop offset="100%" stopColor="#232834" />
          </linearGradient>
        </defs>
        {/* Top stem */}
        <rect x="37" y="2" width="6" height="8" rx="2" fill="#555E70" />
        {/* Upper wide dish */}
        <path
          d="M8 23C16 11 64 11 72 23C58 21.5 22 21.5 8 23Z"
          fill={`url(#${phId})`}
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.7"
        />
        {/* Middle louver tier */}
        <path
          d="M17 29.5C24 22 56 22 63 29.5C51 28.5 29 28.5 17 29.5Z"
          fill={`url(#${phId})`}
          stroke={isOn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)'}
          strokeWidth="0.7"
        />
        {/* Lower diffuser cone + soft inner glow */}
        <path
          d="M27 34.5C32 30 48 30 53 34.5H27Z"
          fill={isOn ? '#E2E8F0' : '#3B4252'}
        />
        {isOn && (
          <ellipse cx="40" cy="35" rx="14" ry="2.2" fill="#FFFFFF" opacity="0.9" />
        )}
      </svg>
    );
  }

  // 'enamel': Kissaten Vintage Matte-Iron Barn Shade with Rolled Porcelain Inner Rim
  const enamelId = `enamel-dome-${uid}`;
  return (
    <svg viewBox="0 0 80 44" fill="none" className={className}>
      <defs>
        <linearGradient id={enamelId} x1="12" y1="8" x2="68" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#323946" />
          <stop offset="32%" stopColor="#4B5568" />
          <stop offset="75%" stopColor="#1E232C" />
          <stop offset="100%" stopColor="#141820" />
        </linearGradient>
      </defs>
      {/* Socket neck */}
      <rect x="36" y="2" width="8" height="6" rx="1.5" fill="#464E5F" />
      <path d="M32 8H48L50 12H30L32 8Z" fill="#2D3340" />
      {/* Wide spun-enamel dome */}
      <path
        d="M30 12H50C61 15 68 23 70 32H10C12 23 19 15 30 12Z"
        fill={`url(#${enamelId})`}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="0.8"
      />
      {/* Porcelain-white inner reflector rim */}
      <ellipse
        cx="40"
        cy="32.5"
        rx="30"
        ry="3.4"
        fill={isOn ? '#F1F5F9' : '#2A303C'}
        stroke="rgba(15,23,42,0.6)"
        strokeWidth="0.7"
      />
      {isOn && (
        <ellipse cx="40" cy="33" rx="16" ry="2" fill="#FFFFFF" opacity="0.95" />
      )}
    </svg>
  );
}

export default function VolumetricSpotlight({
  isOn = true,
  lampStyle = 'banker',
  accentGlow = 'hsla(220, 40%, 50%, 0.16)',
  trackKey,
  anchorRef,
  anchorSelector,
  anchorGap = 18,
}: VolumetricSpotlightProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lampWrapRef = useRef<HTMLDivElement | null>(null);
  const cordRef = useRef<HTMLDivElement | null>(null);
  const shadeBoxRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const anchorConfigRef = useRef({ anchorRef, anchorSelector, anchorGap });
  useEffect(() => {
    anchorConfigRef.current = { anchorRef, anchorSelector, anchorGap };
  }, [anchorRef, anchorSelector, anchorGap]);

  const isOnRef = useRef(isOn);
  useEffect(() => {
    isOnRef.current = isOn;
  }, [isOn]);

  const lampStyleRef = useRef<VintageLampStyle>(lampStyle);
  useEffect(() => {
    lampStyleRef.current = lampStyle;
  }, [lampStyle]);

  const swayVelRef = useRef(0);
  const swayAngleRef = useRef(0);
  const prevTrackKeyRef = useRef(trackKey);

  useEffect(() => {
    if (prevTrackKeyRef.current !== trackKey) {
      prevTrackKeyRef.current = trackKey;
      swayVelRef.current += (Math.random() > 0.5 ? 1 : -1) * 0.028;
    }
  }, [trackKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motes = createDustMotes();
    let rafId = 0;
    let powerLevel = isOnRef.current ? 1 : 0;
    let lastTime = performance.now();

    let pivotY = 0;
    let shadeTopOffset = 14;
    let shadeW = 68;
    let shadeH = 38;

    // Auto-adjusting suspension cord (lowers / raises the lamp to hover just above the card)
    let cordLen = DEFAULT_CORD_PX;
    let targetCordLen = DEFAULT_CORD_PX;
    let hasAnchorMeasurement = false;
    let lastAnchorMeasure = -Infinity;

    const measureLampGeometry = () => {
      const wrapEl = lampWrapRef.current;
      const shadeEl = shadeBoxRef.current;
      if (wrapEl) {
        pivotY = wrapEl.offsetTop;
      }
      if (shadeEl) {
        shadeTopOffset = shadeEl.offsetTop;
        shadeW = shadeEl.offsetWidth || 68;
        shadeH = shadeEl.offsetHeight || 38;
      }
    };

    const measureAnchor = () => {
      const { anchorRef: ref, anchorSelector: selector, anchorGap: gap } = anchorConfigRef.current;
      const root = ref?.current;
      if (!root) return;
      const target = selector ? root.querySelector<HTMLElement>(selector) : root;
      if (!target) return; // e.g. between AnimatePresence slides: keep the previous height
      const rect = target.getBoundingClientRect();
      if (rect.height <= 0) return;

      const optics = LAMP_OPTICS[lampStyleRef.current] ?? LAMP_OPTICS.banker;
      // The shade overlaps the cord by 2px (-mt-0.5); place its light-emitting rim `gap` px above the card.
      const desired = rect.top - gap - shadeH * optics.rimYRatio - pivotY + 2;
      const maxCord = Math.max(MIN_CORD_PX, window.innerHeight * 0.6);
      targetCordLen = Math.max(MIN_CORD_PX, Math.min(maxCord, desired));

      if (!hasAnchorMeasurement) {
        // Snap on first measurement so the lamp doesn't visibly drop on every page entry
        hasAnchorMeasurement = true;
        cordLen = targetCordLen;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureLampGeometry();
      lastAnchorMeasure = -Infinity;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const renderFrame = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const t = now * 0.001;

      // Re-measure the card position periodically (handles layout shifts, pull-to-refresh, slide changes)
      if (anchorConfigRef.current.anchorRef && now - lastAnchorMeasure >= ANCHOR_MEASURE_INTERVAL_MS) {
        lastAnchorMeasure = now;
        measureAnchor();
      }

      if (hasAnchorMeasurement) {
        if (prefersReducedMotion) {
          cordLen = targetCordLen;
        } else {
          cordLen += (targetCordLen - cordLen) * Math.min(1, dt * 0.006);
        }
        if (cordRef.current) {
          const next = `${cordLen.toFixed(1)}px`;
          if (cordRef.current.style.height !== next) {
            cordRef.current.style.height = next;
          }
        }
        shadeTopOffset = cordLen - 2;
      }

      const targetPower = isOnRef.current ? 1 : 0;
      powerLevel += (targetPower - powerLevel) * Math.min(1, dt * 0.01);

      if (!prefersReducedMotion) {
        const springForce = -0.075 * swayAngleRef.current;
        swayVelRef.current = (swayVelRef.current + springForce) * 0.91;
        swayAngleRef.current += swayVelRef.current;
      } else {
        swayAngleRef.current = 0;
      }

      const optics = LAMP_OPTICS[lampStyleRef.current] ?? LAMP_OPTICS.banker;
      const distToRim = shadeTopOffset + shadeH * optics.rimYRatio;
      const swayScale = Math.min(
        1,
        REFERENCE_SWING_RADIUS / Math.max(REFERENCE_SWING_RADIUS, distToRim),
      );
      const idleBreath = prefersReducedMotion ? 0 : Math.sin(t * 0.55) * 0.009;
      const totalAngle = (swayAngleRef.current + idleBreath) * swayScale;

      // IMPORTANT: Do NOT put translateX(-50%) here because Tailwind v4's `-translate-x-1/2`
      // uses CSS `translate: -50% 0` (which is additive with `transform`, previously shifting the
      // SVG lamp 38px off-center away from the light beam!).
      if (lampWrapRef.current) {
        lampWrapRef.current.style.transform = `rotate(${(
          (totalAngle * 180) /
          Math.PI
        ).toFixed(2)}deg)`;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (powerLevel > 0.005) {
        const pivotX = w * 0.5;
        const openingHalfW = shadeW * optics.openingHalfRatio;

        // Exact world coordinates of the kept vintage lamp shade's bottom opening rim
        // tucked ~2px behind the z-20 SVG shade so light pours seamlessly out of the shade itself
        const rimCos = Math.cos(totalAngle);
        const rimSin = Math.sin(totalAngle);
        const originX = pivotX - rimSin * distToRim;
        const originY = pivotY + rimCos * distToRim;

        const beamLength = h * 0.72;
        // Match the ~30deg gallery cone angle painted onto QuoteCard
        const halfSpread = Math.min(w * 0.48, beamLength * 0.58);
        const aimShiftX = -Math.sin(totalAngle) * beamLength * 0.65;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Cohesive, Feather-Soft Atmospheric Air Cone (blurred so there are zero stepped edges!)
        // Rendered at z-[5] BEHIND the z-10 QuoteCard so air haze only appears in the dark room
        // above/around the card, while the card surface itself lights up natively.
        ctx.save();
        if ('filter' in ctx) {
          ctx.filter = 'blur(14px)';
        }
        const topHalf = openingHalfW * 0.92;
        const pLeftX = originX - topHalf * rimCos;
        const pLeftY = originY - topHalf * rimSin;
        const pRightX = originX + topHalf * rimCos;
        const pRightY = originY + topHalf * rimSin;

        const grad = ctx.createRadialGradient(
          originX,
          originY,
          2,
          originX + aimShiftX * 0.45,
          originY + beamLength * 0.24,
          beamLength * 0.76,
        );
        grad.addColorStop(0, `rgba(248, 250, 255, ${0.22 * powerLevel})`);
        grad.addColorStop(0.22, `rgba(242, 246, 252, ${0.11 * powerLevel})`);
        grad.addColorStop(0.58, `rgba(238, 243, 250, ${0.035 * powerLevel})`);
        grad.addColorStop(1, 'rgba(238, 243, 250, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pLeftX, pLeftY);
        ctx.lineTo(pRightX, pRightY);
        ctx.lineTo(originX + halfSpread + aimShiftX, originY + beamLength);
        ctx.lineTo(originX - halfSpread + aimShiftX, originY + beamLength);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 3. Delicate Silver-Ivory Dust Motes Drifting Through the Beam
        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.x += m.vx * dt * 0.06 + Math.sin(t * 0.65 + m.phase) * 0.0001;
            m.y += m.vy * dt * 0.06;
            if (m.y < 0.06) {
              m.y = 0.72;
              m.x = 0.24 + Math.random() * 0.52;
            }
            if (m.x < 0.1) m.x = 0.9;
            if (m.x > 0.9) m.x = 0.1;
          }

          const px = m.x * w;
          const py = m.y * h;
          if (py <= originY + 8) continue;

          const relY = (py - originY) / beamLength;
          if (relY <= 0 || relY >= 1) continue;

          const coneCenterAtY = originX + aimShiftX * relY;
          const coneRadiusAtY = 22 + halfSpread * 0.92 * relY;
          const distFromAxis = Math.abs(px - coneCenterAtY);
          if (distFromAxis >= coneRadiusAtY) continue;

          const radialFalloff = Math.pow(1 - distFromAxis / coneRadiusAtY, 1.85);
          const depthFalloff = Math.pow(1 - relY, 1.2);
          const twinkle = prefersReducedMotion
            ? 0.8
            : 0.5 + 0.5 * Math.sin(t * m.twinkleSpeed + m.phase);
          const moteLum = m.alpha * radialFalloff * depthFalloff * twinkle * powerLevel;

          if (moteLum < 0.03) continue;

          const moteGrad = ctx.createRadialGradient(px, py, 0, px, py, m.radius * 3);
          moteGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, moteLum * 1.25)})`);
          moteGrad.addColorStop(0.45, `rgba(226, 234, 248, ${moteLum * 0.45})`);
          moteGrad.addColorStop(1, 'rgba(226, 234, 248, 0)');

          ctx.fillStyle = moteGrad;
          ctx.beginPath();
          ctx.arc(px, py, m.radius * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion]);

  return (
    <>
      {/* Unified Dark Neumorphic Stage Backdrop (#1A1E26 base with subtle cover ambient echo) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 transition-all duration-700"
        style={{
          background: isOn
            ? `
              radial-gradient(ellipse 60% 50% at 50% 48%, ${accentGlow} 0%, transparent 70%),
              radial-gradient(ellipse 90% 80% at 50% 36%, #202530 0%, #1A1E26 62%, #13161D 100%)
            `
            : 'radial-gradient(ellipse 90% 80% at 50% 36%, #1B1F28 0%, #161921 68%, #11141A 100%)',
        }}
      />

      {/* Subtle Atmospheric Air Cone in the Dark Room (z-[5], behind QuoteCard z-10 so it NEVER washes out the card!) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[5]"
      />

      {/* SINGLE Suspended Vintage Pendant Lamp on a 1px Braided Cord */}
      <div
        ref={lampWrapRef}
        aria-hidden="true"
        style={{ top: 'env(safe-area-inset-top)' }}
        className="fixed left-1/2 -translate-x-1/2 z-20 origin-top flex flex-col items-center pointer-events-none select-none"
      >
        {/* Ultra-thin 1px braided suspension cord (auto-adjusts length to hover just above the card) */}
        <div
          ref={cordRef}
          style={{ height: `${DEFAULT_CORD_PX}px` }}
          className="w-px bg-gradient-to-b from-white/10 via-white/30 to-white/45"
        />

        {/* Single Vintage Shade */}
        <div
          ref={shadeBoxRef}
          className="-mt-0.5 drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]"
        >
          <VintageLampShadeSvg
            style={lampStyle}
            isOn={isOn}
            className="w-[68px] h-[38px] sm:w-[76px] sm:h-[42px]"
          />
        </div>
      </div>
    </>
  );
}
