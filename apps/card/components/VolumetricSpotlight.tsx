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
   * Container holding `[data-quote-card-body]` card surfaces.
   * VolumetricSpotlight automatically adjusts its cord length to hover `anchorGap` px above
   * the active card and projects real-time world-space light onto all visible card surfaces.
   */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Selector for the primary active card used to govern suspension cord height. */
  anchorSelector?: string;
  /** Gap in px between the shade's light-emitting rim and the active card's top edge. */
  anchorGap?: number;
}

const DUST_COUNT = 18;
const MIN_CORD_PX = 10;
const DEFAULT_CORD_PX = 18;
const DEFAULT_ANCHOR_GAP = 44;
const REFERENCE_SWING_RADIUS = 56;
const CARD_QUERY_INTERVAL_MS = 160;

function createDustMotes(): DustMote[] {
  const list: DustMote[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    list.push({
      x: 0.28 + Math.random() * 0.44,
      y: 0.04 + Math.random() * 0.80,
      vx: (Math.random() - 0.5) * 0.00012,
      vy: -0.00005 - Math.random() * 0.00011,
      radius: 0.6 + Math.random() * 1.0,
      alpha: 0.20 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.6 + Math.random() * 1.2,
    });
  }
  return list;
}

const LAMP_OPTICS: Record<
  VintageLampStyle,
  {
    openingHalfRatio: number;
    rimYRatio: number;
    coneSlope: number;
    tintRgb: string;
  }
> = {
  banker: {
    openingHalfRatio: 0.30,
    rimYRatio: 0.73,
    coneSlope: 0.58,
    tintRgb: '255, 249, 234',
  },
  pleated: {
    openingHalfRatio: 0.29,
    rimYRatio: 0.71,
    coneSlope: 0.64,
    tintRgb: '255, 251, 242',
  },
  bauhaus: {
    openingHalfRatio: 0.21,
    rimYRatio: 0.75,
    coneSlope: 0.48,
    tintRgb: '246, 249, 255',
  },
  enamel: {
    openingHalfRatio: 0.34,
    rimYRatio: 0.70,
    coneSlope: 0.68,
    tintRgb: '255, 247, 228',
  },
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
        <rect x="36" y="2" width="8" height="5" rx="1.5" fill={`url(#${capId})`} />
        <path d="M29 7H51L54 12H26L29 7Z" fill={`url(#${capId})`} />
        <path
          d="M24 12H56L68 31C68.8 32.3 67.9 34 66.3 34H13.7C12.1 34 11.2 32.3 12 31L24 12Z"
          fill={`url(#${glassId})`}
          stroke={isOn ? 'rgba(167, 243, 208, 0.35)' : 'rgba(255,255,255,0.1)'}
          strokeWidth="0.9"
        />
        <path
          d="M28 14L20 31"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2"
          strokeLinecap="round"
        />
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
    return (
      <svg viewBox="0 0 80 44" fill="none" className={className}>
        <defs>
          <linearGradient id={opalId} x1="40" y1="10" x2="40" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isOn ? '#E8ECF2' : '#4A5262'} />
            <stop offset="65%" stopColor={isOn ? '#CBD4E1' : '#343B48'} />
            <stop offset="100%" stopColor={isOn ? '#F8FAFC' : '#282E3A'} />
          </linearGradient>
        </defs>
        <path d="M35 2H45V7H35V2Z" fill="#525B6C" />
        <path d="M30 7C30 5.5 50 5.5 50 7L52 11H28L30 7Z" fill="#687387" />
        <path
          d="M28 11H52L69 31C65 34.5 59 34.5 55 32C51 34.8 45 34.8 40 32.2C35 34.8 29 34.8 25 32C21 34.5 15 34.5 11 31L28 11Z"
          fill={`url(#${opalId})`}
          stroke={isOn ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.14)'}
          strokeWidth="0.8"
        />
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
        <rect x="37" y="2" width="6" height="8" rx="2" fill="#555E70" />
        <path
          d="M8 23C16 11 64 11 72 23C58 21.5 22 21.5 8 23Z"
          fill={`url(#${phId})`}
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.7"
        />
        <path
          d="M17 29.5C24 22 56 22 63 29.5C51 28.5 29 28.5 17 29.5Z"
          fill={`url(#${phId})`}
          stroke={isOn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)'}
          strokeWidth="0.7"
        />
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
      <rect x="36" y="2" width="8" height="6" rx="1.5" fill="#464E5F" />
      <path d="M32 8H48L50 12H30L32 8Z" fill="#2D3340" />
      <path
        d="M30 12H50C61 15 68 23 70 32H10C12 23 19 15 30 12Z"
        fill={`url(#${enamelId})`}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="0.8"
      />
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

interface TrackedCardSurface {
  el: HTMLElement;
  isActive: boolean;
  baseRadius: number;
  offsetW: number;
}

interface MeasuredCardRect {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
  isActive: boolean;
}

export default function VolumetricSpotlight({
  isOn = true,
  lampStyle = 'banker',
  accentGlow = 'hsla(220, 40%, 50%, 0.16)',
  trackKey,
  anchorRef,
  anchorSelector = '[data-quote-card-body="active"]',
  anchorGap = DEFAULT_ANCHOR_GAP,
}: VolumetricSpotlightProps) {
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lampWrapRef = useRef<HTMLDivElement | null>(null);
  const cordRef = useRef<HTMLDivElement | null>(null);
  const shadeBoxRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const isOnRef = useRef(isOn);
  useEffect(() => {
    isOnRef.current = isOn;
  }, [isOn]);

  const lampStyleRef = useRef<VintageLampStyle>(lampStyle);
  useEffect(() => {
    lampStyleRef.current = lampStyle;
  }, [lampStyle]);

  const anchorConfigRef = useRef({ anchorRef, anchorSelector, anchorGap });
  useEffect(() => {
    anchorConfigRef.current = { anchorRef, anchorSelector, anchorGap };
  }, [anchorRef, anchorSelector, anchorGap]);

  const swayVelRef = useRef(0);
  const swayAngleRef = useRef(0);
  const prevTrackKeyRef = useRef(trackKey);
  const needsCardQueryRef = useRef(true);

  useEffect(() => {
    needsCardQueryRef.current = true;
    if (prevTrackKeyRef.current !== trackKey) {
      prevTrackKeyRef.current = trackKey;
      swayVelRef.current += (Math.random() > 0.5 ? 1 : -1) * 0.028;
    }
  }, [trackKey]);

  useEffect(() => {
    const backCanvas = backCanvasRef.current;
    const frontCanvas = frontCanvasRef.current;
    if (!backCanvas || !frontCanvas) return;
    const backCtx = backCanvas.getContext('2d');
    const frontCtx = frontCanvas.getContext('2d');
    if (!backCtx || !frontCtx) return;

    const motes = createDustMotes();
    let rafId = 0;
    let powerLevel = isOnRef.current ? 1 : 0;
    let lastTime = performance.now();

    let pivotY = 0;
    let shadeTopOffset = DEFAULT_CORD_PX - 2;
    let shadeW = 82;
    let shadeH = 46;

    let cordLen = DEFAULT_CORD_PX;
    let targetCordLen = DEFAULT_CORD_PX;
    let hasAnchorMeasurement = false;
    let lastCardQueryTime = -Infinity;
    let trackedCards: TrackedCardSurface[] = [];

    const measureLampGeometry = () => {
      const wrapEl = lampWrapRef.current;
      const shadeEl = shadeBoxRef.current;
      if (wrapEl) {
        pivotY = wrapEl.offsetTop;
      }
      if (shadeEl) {
        shadeW = shadeEl.offsetWidth || 82;
        shadeH = shadeEl.offsetHeight || 46;
      }
    };

    const queryCardElements = () => {
      const root = anchorConfigRef.current.anchorRef?.current;
      if (!root) {
        trackedCards = [];
        return;
      }
      const nodes = root.querySelectorAll<HTMLElement>('[data-quote-card-body]');
      const list: TrackedCardSurface[] = [];
      nodes.forEach((el) => {
        const style = window.getComputedStyle(el);
        if (style.visibility === 'hidden') return;
        const baseRadius = parseFloat(style.borderTopLeftRadius) || 26;
        list.push({
          el,
          isActive: el.dataset.quoteCardBody === 'active',
          baseRadius,
          offsetW: el.offsetWidth || 0,
        });
      });
      trackedCards = list;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;

      for (const [cvs, c] of [
        [backCanvas, backCtx],
        [frontCanvas, frontCtx],
      ] as const) {
        cvs.width = Math.floor(w * dpr);
        cvs.height = Math.floor(h * dpr);
        cvs.style.width = `${w}px`;
        cvs.style.height = `${h}px`;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      measureLampGeometry();
      needsCardQueryRef.current = true;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const renderFrame = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const t = now * 0.001;
      const w = window.innerWidth;
      const h = window.innerHeight;

      // 1. READ PHASE (before any DOM style writes so getBoundingClientRect triggers zero reflow)
      if (
        anchorConfigRef.current.anchorRef &&
        (needsCardQueryRef.current || now - lastCardQueryTime >= CARD_QUERY_INTERVAL_MS)
      ) {
        needsCardQueryRef.current = false;
        lastCardQueryTime = now;
        queryCardElements();
      }

      const cardRects: MeasuredCardRect[] = [];
      let activeCardRect: MeasuredCardRect | null = null;
      for (let i = 0; i < trackedCards.length; i += 1) {
        const item = trackedCards[i];
        if (!item.el.isConnected) continue;
        const r = item.el.getBoundingClientRect();
        if (r.width <= 4 || r.height <= 4) continue;
        const scale = item.offsetW > 0 ? r.width / item.offsetW : 1;
        const entry: MeasuredCardRect = {
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
          radius: item.baseRadius * scale,
          isActive: item.isActive,
        };
        cardRects.push(entry);
        if (item.isActive && !activeCardRect) {
          activeCardRect = entry;
        }
      }

      const optics = LAMP_OPTICS[lampStyleRef.current] ?? LAMP_OPTICS.banker;

      if (activeCardRect) {
        const cardCenterDist = Math.abs(activeCardRect.left + activeCardRect.width * 0.5 - w * 0.5);
        // Avoid bobbing the cord mid-swipe when the active card is dragged far off-center
        if (!hasAnchorMeasurement || cardCenterDist < activeCardRect.width * 0.35) {
          const gap = anchorConfigRef.current.anchorGap;
          const desired = activeCardRect.top - gap - shadeH * optics.rimYRatio - pivotY + 2;
          const maxCord = Math.max(MIN_CORD_PX, h * 0.58);
          targetCordLen = Math.max(MIN_CORD_PX, Math.min(maxCord, desired));

          if (!hasAnchorMeasurement) {
            hasAnchorMeasurement = true;
            cordLen = targetCordLen;
          }
        }
      }

      // 2. PHYSICS & DOM WRITE PHASE
      if (hasAnchorMeasurement) {
        if (prefersReducedMotion) {
          cordLen = targetCordLen;
        } else {
          cordLen += (targetCordLen - cordLen) * Math.min(1, dt * 0.007);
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

      const distToRim = shadeTopOffset + shadeH * optics.rimYRatio;
      const swayScale = Math.min(
        1,
        REFERENCE_SWING_RADIUS / Math.max(REFERENCE_SWING_RADIUS, distToRim),
      );
      const idleBreath = prefersReducedMotion ? 0 : Math.sin(t * 0.55) * 0.009;
      const totalAngle = (swayAngleRef.current + idleBreath) * swayScale;

      if (lampWrapRef.current) {
        lampWrapRef.current.style.transform = `rotate(${(
          (totalAngle * 180) /
          Math.PI
        ).toFixed(2)}deg)`;
      }

      // 3. CANVAS RENDERING PHASE (Back Air Canvas z-[5] + Front Card Surface Projection z-[15])
      backCtx.clearRect(0, 0, w, h);
      frontCtx.clearRect(0, 0, w, h);

      if (powerLevel > 0.005) {
        const pivotX = w * 0.5;
        const openingHalfW = shadeW * optics.openingHalfRatio;
        const rimCos = Math.cos(totalAngle);
        const rimSin = Math.sin(totalAngle);
        const originX = pivotX - rimSin * distToRim;
        const originY = pivotY + rimCos * distToRim;

        const beamLength = Math.max(h * 0.72, h - originY + 80);
        const topHalf = openingHalfW * 0.96;
        const halfSpread = topHalf + beamLength * optics.coneSlope;
        const aimShiftX = -Math.sin(totalAngle) * beamLength * 0.68;

        const pLeftX = originX - topHalf * rimCos;
        const pLeftY = originY - topHalf * rimSin;
        const pRightX = originX + topHalf * rimCos;
        const pRightY = originY + topHalf * rimSin;

        // --- A. BACK CANVAS (z-[5]): Atmospheric Tyndall Air Beam & Dust Motes in the Dark Room ---
        backCtx.save();
        backCtx.globalCompositeOperation = 'lighter';

        backCtx.save();
        if ('filter' in backCtx) {
          backCtx.filter = 'blur(11px)';
        }
        const airGrad = backCtx.createRadialGradient(
          originX,
          originY,
          2,
          originX + aimShiftX * 0.45,
          originY + beamLength * 0.22,
          beamLength * 0.74,
        );
        airGrad.addColorStop(0, `rgba(${optics.tintRgb}, ${0.30 * powerLevel})`);
        airGrad.addColorStop(0.18, `rgba(${optics.tintRgb}, ${0.15 * powerLevel})`);
        airGrad.addColorStop(0.52, `rgba(238, 243, 250, ${0.045 * powerLevel})`);
        airGrad.addColorStop(1, 'rgba(238, 243, 250, 0)');

        backCtx.fillStyle = airGrad;
        backCtx.beginPath();
        backCtx.moveTo(pLeftX, pLeftY);
        backCtx.lineTo(pRightX, pRightY);
        backCtx.lineTo(originX + halfSpread + aimShiftX, originY + beamLength);
        backCtx.lineTo(originX - halfSpread + aimShiftX, originY + beamLength);
        backCtx.closePath();
        backCtx.fill();
        backCtx.restore();

        // Concentrated upper air shaft directly beneath the shade opening
        backCtx.save();
        if ('filter' in backCtx) {
          backCtx.filter = 'blur(5px)';
        }
        const innerLen = Math.min(beamLength * 0.34, 180);
        const innerSpread = topHalf + innerLen * optics.coneSlope;
        const innerShiftX = -Math.sin(totalAngle) * innerLen * 0.68;
        const innerGrad = backCtx.createLinearGradient(
          originX,
          originY,
          originX + innerShiftX,
          originY + innerLen,
        );
        innerGrad.addColorStop(0, `rgba(${optics.tintRgb}, ${0.42 * powerLevel})`);
        innerGrad.addColorStop(0.38, `rgba(${optics.tintRgb}, ${0.18 * powerLevel})`);
        innerGrad.addColorStop(1, `rgba(${optics.tintRgb}, 0)`);

        backCtx.fillStyle = innerGrad;
        backCtx.beginPath();
        backCtx.moveTo(pLeftX, pLeftY);
        backCtx.lineTo(pRightX, pRightY);
        backCtx.lineTo(originX + innerSpread + innerShiftX, originY + innerLen);
        backCtx.lineTo(originX - innerSpread + innerShiftX, originY + innerLen);
        backCtx.closePath();
        backCtx.fill();

        const haloRadius = openingHalfW * 1.45;
        const haloGrad = backCtx.createRadialGradient(
          originX,
          originY + 2,
          1,
          originX,
          originY + 5,
          haloRadius,
        );
        haloGrad.addColorStop(0, `rgba(${optics.tintRgb}, ${0.42 * powerLevel})`);
        haloGrad.addColorStop(0.5, `rgba(${optics.tintRgb}, ${0.14 * powerLevel})`);
        haloGrad.addColorStop(1, `rgba(${optics.tintRgb}, 0)`);
        backCtx.fillStyle = haloGrad;
        backCtx.beginPath();
        backCtx.arc(originX, originY + 5, haloRadius, 0, Math.PI * 2);
        backCtx.fill();
        backCtx.restore();

        // Drifting dust motes in the room air
        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.x += m.vx * dt * 0.06 + Math.sin(t * 0.65 + m.phase) * 0.0001;
            m.y += m.vy * dt * 0.06;
            if (m.y < 0.02) {
              m.y = 0.85;
              m.x = 0.24 + Math.random() * 0.52;
            }
            if (m.x < 0.1) m.x = 0.9;
            if (m.x > 0.9) m.x = 0.1;
          }

          const relY = m.y;
          if (relY <= 0.01 || relY >= 1) continue;

          const px = m.x * w;
          const py = originY + 6 + relY * beamLength * 0.85;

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

          const moteGrad = backCtx.createRadialGradient(px, py, 0, px, py, m.radius * 3);
          moteGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, moteLum * 1.25)})`);
          moteGrad.addColorStop(0.45, `rgba(226, 234, 248, ${moteLum * 0.45})`);
          moteGrad.addColorStop(1, 'rgba(226, 234, 248, 0)');

          backCtx.fillStyle = moteGrad;
          backCtx.beginPath();
          backCtx.arc(px, py, m.radius * 3, 0, Math.PI * 2);
          backCtx.fill();
        }

        backCtx.restore();

        // --- B. FRONT CANVAS (z-[15]): True Scene-Space Spotlight Projected Onto Card Surfaces ---
        if (cardRects.length > 0) {
          frontCtx.save();
          // Nonzero winding over clockwise roundRects forms the exact union of all visible cards
          // with zero double-blending in overlapping stack regions.
          frontCtx.beginPath();
          for (let i = 0; i < cardRects.length; i += 1) {
            const r = cardRects[i];
            frontCtx.roundRect(r.left, r.top, r.width, r.height, r.radius);
          }
          frontCtx.clip();

          const cardTopY = activeCardRect ? activeCardRect.top : originY + 44;
          const cardHeight = activeCardRect ? activeCardRect.height : 400;
          const cardReach = Math.max(280, cardTopY - originY + cardHeight * 1.05);
          const cardShiftX = -Math.sin(totalAngle) * cardReach * 0.68;
          const cardSpread = topHalf + cardReach * optics.coneSlope;

          // 1. Ambient shadow falloff outside the spotlight cone (gives unlit card shoulders depth)
          const focusCenterX = originX - Math.sin(totalAngle) * 120 * 0.68;
          const focusCenterY = originY + Math.max(90, (cardTopY - originY) + cardHeight * 0.28);
          const shadowRadius = Math.max(240, cardHeight * 0.85);
          const shadowGrad = frontCtx.createRadialGradient(
            focusCenterX,
            focusCenterY,
            shadowRadius * 0.24,
            focusCenterX,
            focusCenterY,
            shadowRadius,
          );
          shadowGrad.addColorStop(0, 'rgba(5, 7, 12, 0)');
          shadowGrad.addColorStop(0.55, `rgba(5, 7, 12, ${0.14 * powerLevel})`);
          shadowGrad.addColorStop(1, `rgba(5, 7, 12, ${0.38 * powerLevel})`);
          frontCtx.fillStyle = shadowGrad;
          frontCtx.fillRect(0, 0, w, h);

          // 2. Feathered spotlight cone projected directly from the live lamp rim `(originX, originY)`
          frontCtx.save();
          frontCtx.globalCompositeOperation = 'lighter';
          if ('filter' in frontCtx) {
            frontCtx.filter = 'blur(16px)';
          }

          const surfaceConeGrad = frontCtx.createRadialGradient(
            originX,
            originY,
            4,
            originX + cardShiftX * 0.35,
            originY + cardReach * 0.22,
            cardReach,
          );
          surfaceConeGrad.addColorStop(0, `rgba(${optics.tintRgb}, ${0.44 * powerLevel})`);
          surfaceConeGrad.addColorStop(0.16, `rgba(${optics.tintRgb}, ${0.28 * powerLevel})`);
          surfaceConeGrad.addColorStop(0.45, `rgba(${optics.tintRgb}, ${0.13 * powerLevel})`);
          surfaceConeGrad.addColorStop(0.78, `rgba(${optics.tintRgb}, ${0.04 * powerLevel})`);
          surfaceConeGrad.addColorStop(1, `rgba(${optics.tintRgb}, 0)`);

          frontCtx.fillStyle = surfaceConeGrad;
          frontCtx.beginPath();
          frontCtx.moveTo(pLeftX, pLeftY);
          frontCtx.lineTo(pRightX, pRightY);
          frontCtx.lineTo(originX + cardSpread + cardShiftX, originY + cardReach);
          frontCtx.lineTo(originX - cardSpread + cardShiftX, originY + cardReach);
          frontCtx.closePath();
          frontCtx.fill();

          // Warm incident hotspot right where the beam first lands on the upper card crown
          const distToCardTop = Math.max(12, cardTopY - originY);
          const entryX = originX - Math.sin(totalAngle) * distToCardTop * 0.68;
          const entryY = cardTopY + 14;
          const entryRadius = Math.max(95, (topHalf + distToCardTop * optics.coneSlope) * 1.65);
          const entryGrad = frontCtx.createRadialGradient(
            entryX,
            cardTopY - 8,
            4,
            entryX,
            entryY,
            entryRadius,
          );
          entryGrad.addColorStop(0, `rgba(${optics.tintRgb}, ${0.26 * powerLevel})`);
          entryGrad.addColorStop(0.45, `rgba(${optics.tintRgb}, ${0.10 * powerLevel})`);
          entryGrad.addColorStop(1, `rgba(${optics.tintRgb}, 0)`);
          frontCtx.fillStyle = entryGrad;
          frontCtx.beginPath();
          frontCtx.arc(entryX, entryY, entryRadius, 0, Math.PI * 2);
          frontCtx.fill();
          frontCtx.restore();

          // 3. Specular top-rim catchlight tracking the live beam position along the active card's top border
          if (activeCardRect && activeCardRect.top > originY) {
            const dy = activeCardRect.top - originY;
            const beamCenterOnTop = originX - Math.sin(totalAngle) * dy * 0.68;
            const beamHalfOnTop = (topHalf + dy * optics.coneSlope) * 1.25;
            const rimLeft = Math.max(
              activeCardRect.left + activeCardRect.radius * 0.75,
              beamCenterOnTop - beamHalfOnTop,
            );
            const rimRight = Math.min(
              activeCardRect.left + activeCardRect.width - activeCardRect.radius * 0.75,
              beamCenterOnTop + beamHalfOnTop,
            );

            if (rimRight > rimLeft + 8) {
              const rimGrad = frontCtx.createRadialGradient(
                beamCenterOnTop,
                activeCardRect.top + 1,
                2,
                beamCenterOnTop,
                activeCardRect.top + 1,
                beamHalfOnTop,
              );
              rimGrad.addColorStop(0, `rgba(255, 253, 244, ${0.86 * powerLevel})`);
              rimGrad.addColorStop(0.5, `rgba(${optics.tintRgb}, ${0.38 * powerLevel})`);
              rimGrad.addColorStop(1, `rgba(${optics.tintRgb}, 0)`);
              frontCtx.fillStyle = rimGrad;
              frontCtx.fillRect(rimLeft, activeCardRect.top, rimRight - rimLeft, 1.8);
            }
          }

          frontCtx.restore();
        }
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

      {/* Rear Atmospheric Air Cone & Dust Motes in the Dark Room (z-[5], behind z-10 cards) */}
      <canvas
        ref={backCanvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[5]"
      />

      {/* World-Space Card Surface Spotlight Projection (z-[15], clipped strictly to card silhouettes) */}
      <canvas
        ref={frontCanvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[15]"
      />

      {/* SINGLE Suspended Vintage Pendant Lamp on an Auto-Adjusting 1px Braided Cord */}
      <div
        ref={lampWrapRef}
        aria-hidden="true"
        style={{ top: 'env(safe-area-inset-top)' }}
        className="fixed left-1/2 -translate-x-1/2 z-20 origin-top flex flex-col items-center pointer-events-none select-none"
      >
        <div
          ref={cordRef}
          style={{ height: `${DEFAULT_CORD_PX}px` }}
          className="w-px bg-gradient-to-b from-white/10 via-white/30 to-white/45"
        />

        <div
          ref={shadeBoxRef}
          className="-mt-0.5 drop-shadow-[0_8px_18px_rgba(0,0,0,0.6)]"
        >
          <VintageLampShadeSvg
            style={lampStyle}
            isOn={isOn}
            className="w-[82px] h-[46px] sm:w-[94px] sm:h-[52px]"
          />
        </div>
      </div>
    </>
  );
}
