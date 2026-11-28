'use client';

import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

interface DustMote {
  /** Normalized x in [0, 1] */
  x: number;
  /** Normalized y in [0, 0.85] */
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  twinkleSpeed: number;
}

interface RayShaft {
  angleOffset: number;
  widthFactor: number;
  alpha: number;
  speed: number;
  phase: number;
}

export interface VolumetricSpotlightProps {
  /** Whether the spotlight is switched on */
  isOn?: boolean;
  /** Subtle cover hue glow string from active book */
  accentGlow?: string;
  /** Active index or key used to give a gentle tracking impulse on card change */
  trackKey?: string | number;
}

const DUST_COUNT = 44;

function createDustMotes(): DustMote[] {
  const list: DustMote[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    list.push({
      x: 0.2 + Math.random() * 0.6,
      y: 0.03 + Math.random() * 0.72,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00008 - Math.random() * 0.00016,
      radius: 0.8 + Math.random() * 1.6,
      alpha: 0.35 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.8 + Math.random() * 1.8,
    });
  }
  return list;
}

const RAY_SHAFTS: RayShaft[] = [
  { angleOffset: -0.21, widthFactor: 0.09, alpha: 0.055, speed: 0.55, phase: 0.2 },
  { angleOffset: -0.12, widthFactor: 0.12, alpha: 0.075, speed: 0.42, phase: 1.4 },
  { angleOffset: -0.04, widthFactor: 0.14, alpha: 0.09, speed: 0.38, phase: 2.7 },
  { angleOffset: 0.0, widthFactor: 0.18, alpha: 0.11, speed: 0.3, phase: 0.8 },
  { angleOffset: 0.06, widthFactor: 0.13, alpha: 0.085, speed: 0.47, phase: 3.9 },
  { angleOffset: 0.14, widthFactor: 0.11, alpha: 0.07, speed: 0.51, phase: 5.1 },
  { angleOffset: 0.22, widthFactor: 0.08, alpha: 0.05, speed: 0.62, phase: 2.1 },
];

export default function VolumetricSpotlight({
  isOn = true,
  accentGlow = 'hsla(38, 60%, 50%, 0.2)',
  trackKey,
}: VolumetricSpotlightProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lampHeadRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const isOnRef = useRef(isOn);
  useEffect(() => {
    isOnRef.current = isOn;
  }, [isOn]);

  // Subtle physical pendulum impulse when switching cards
  const swayVelRef = useRef(0);
  const swayAngleRef = useRef(0);
  const prevTrackKeyRef = useRef(trackKey);

  useEffect(() => {
    if (prevTrackKeyRef.current !== trackKey) {
      prevTrackKeyRef.current = trackKey;
      swayVelRef.current += (Math.random() > 0.5 ? 1 : -1) * 0.035;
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

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const renderFrame = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const t = now * 0.001;

      // Smooth filament power-on / warm-down curve
      const targetPower = isOnRef.current ? 1 : 0;
      powerLevel += (targetPower - powerLevel) * Math.min(1, dt * 0.01);

      // Damped spring pendulum for the 3D lamp head + idle micro-breath
      if (!prefersReducedMotion) {
        const springForce = -0.08 * swayAngleRef.current;
        swayVelRef.current = (swayVelRef.current + springForce) * 0.9;
        swayAngleRef.current += swayVelRef.current;
      } else {
        swayAngleRef.current = 0;
      }

      const idleBreath = prefersReducedMotion ? 0 : Math.sin(t * 0.65) * 0.012;
      const totalAngle = swayAngleRef.current + idleBreath;

      if (lampHeadRef.current) {
        lampHeadRef.current.style.transform = `translateX(-50%) rotate(${(
          (totalAngle * 180) /
          Math.PI
        ).toFixed(2)}deg)`;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (powerLevel > 0.005) {
        // Lamp nozzle aperture coordinates (matches bottom lens of the 3D lamp fixture)
        const originX = w * 0.5 - Math.sin(totalAngle) * 18;
        const originY = 46;
        const beamLength = h * 0.88;
        const halfSpread = Math.min(w * 0.46, 390);
        const aimShiftX = Math.sin(totalAngle) * beamLength * 0.45;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Wide soft volumetric atmospheric cone
        const mainGrad = ctx.createRadialGradient(
          originX,
          originY,
          4,
          originX + aimShiftX * 0.6,
          originY + beamLength * 0.25,
          beamLength * 0.85,
        );
        mainGrad.addColorStop(0, `rgba(255, 249, 224, ${0.42 * powerLevel})`);
        mainGrad.addColorStop(0.16, `rgba(255, 243, 204, ${0.22 * powerLevel})`);
        mainGrad.addColorStop(0.48, `rgba(255, 238, 192, ${0.085 * powerLevel})`);
        mainGrad.addColorStop(0.82, `rgba(255, 235, 185, ${0.02 * powerLevel})`);
        mainGrad.addColorStop(1, 'rgba(255, 235, 185, 0)');

        ctx.fillStyle = mainGrad;
        ctx.beginPath();
        ctx.moveTo(originX - 18, originY);
        ctx.lineTo(originX + 18, originY);
        ctx.lineTo(originX + halfSpread * 1.28 + aimShiftX, originY + beamLength);
        ctx.lineTo(originX - halfSpread * 1.28 + aimShiftX, originY + beamLength);
        ctx.closePath();
        ctx.fill();

        // 2. Individual shimmering Tyndall God-Ray shafts
        for (let i = 0; i < RAY_SHAFTS.length; i += 1) {
          const ray = RAY_SHAFTS[i];
          const wave = prefersReducedMotion
            ? 0
            : Math.sin(t * ray.speed + ray.phase) * 0.022;
          const rayAngle = totalAngle + ray.angleOffset + wave;
          const endCenterX = originX + Math.tan(rayAngle) * beamLength;
          const endHalfW = halfSpread * ray.widthFactor;
          const shimmer = prefersReducedMotion
            ? 1
            : 0.82 + 0.18 * Math.sin(t * (ray.speed * 1.4) + ray.phase * 1.7);
          const alpha = ray.alpha * shimmer * powerLevel;

          const shaftGrad = ctx.createLinearGradient(
            originX,
            originY,
            endCenterX,
            originY + beamLength * 0.88,
          );
          shaftGrad.addColorStop(0, `rgba(255, 250, 230, ${alpha * 1.6})`);
          shaftGrad.addColorStop(0.28, `rgba(255, 244, 210, ${alpha})`);
          shaftGrad.addColorStop(0.68, `rgba(255, 240, 200, ${alpha * 0.32})`);
          shaftGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');

          ctx.fillStyle = shaftGrad;
          ctx.beginPath();
          ctx.moveTo(originX - 8, originY);
          ctx.lineTo(originX + 8, originY);
          ctx.lineTo(endCenterX + endHalfW, originY + beamLength);
          ctx.lineTo(endCenterX - endHalfW, originY + beamLength);
          ctx.closePath();
          ctx.fill();
        }

        // 3. Intense lens hotspot bloom right under the Fresnel aperture
        const nozzleBloom = ctx.createRadialGradient(
          originX,
          originY + 2,
          1,
          originX,
          originY + 10,
          76,
        );
        nozzleBloom.addColorStop(0, `rgba(255, 253, 240, ${0.85 * powerLevel})`);
        nozzleBloom.addColorStop(0.3, `rgba(255, 238, 185, ${0.38 * powerLevel})`);
        nozzleBloom.addColorStop(1, 'rgba(255, 230, 160, 0)');
        ctx.fillStyle = nozzleBloom;
        ctx.beginPath();
        ctx.arc(originX, originY + 6, 76, 0, Math.PI * 2);
        ctx.fill();

        // 4. Floating sunlit dust motes — ONLY illuminated when inside the light cone!
        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.x += m.vx * dt * 0.06 + Math.sin(t * 0.7 + m.phase) * 0.00012;
            m.y += m.vy * dt * 0.06;
            if (m.y < 0.04) {
              m.y = 0.74;
              m.x = 0.22 + Math.random() * 0.56;
            }
            if (m.x < 0.1) m.x = 0.9;
            if (m.x > 0.9) m.x = 0.1;
          }

          const px = m.x * w;
          const py = m.y * h;
          if (py <= originY + 6) continue;

          // Compute exact radial distance from the beam centerline at depth py
          const relY = (py - originY) / beamLength;
          if (relY <= 0 || relY >= 1) continue;

          const coneCenterAtY = originX + aimShiftX * relY;
          const coneRadiusAtY = 18 + halfSpread * 0.95 * relY;
          const distFromAxis = Math.abs(px - coneCenterAtY);
          if (distFromAxis >= coneRadiusAtY) continue;

          // Gaussian radial + longitudinal light intensity at mote position
          const radialFalloff = Math.pow(1 - distFromAxis / coneRadiusAtY, 1.8);
          const depthFalloff = Math.pow(1 - relY, 1.15);
          const twinkle = prefersReducedMotion
            ? 0.85
            : 0.55 + 0.45 * Math.sin(t * m.twinkleSpeed + m.phase);
          const moteLum = m.alpha * radialFalloff * depthFalloff * twinkle * powerLevel;

          if (moteLum < 0.03) continue;

          const moteGrad = ctx.createRadialGradient(px, py, 0, px, py, m.radius * 3.2);
          moteGrad.addColorStop(0, `rgba(255, 252, 232, ${Math.min(1, moteLum * 1.35)})`);
          moteGrad.addColorStop(0.4, `rgba(255, 236, 178, ${moteLum * 0.55})`);
          moteGrad.addColorStop(1, 'rgba(255, 230, 160, 0)');

          ctx.fillStyle = moteGrad;
          ctx.beginPath();
          ctx.arc(px, py, m.radius * 3.2, 0, Math.PI * 2);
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
      {/* Quiet Dark Bookstore / Exhibition Stage Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 transition-all duration-700"
        style={{
          background: isOn
            ? `
              radial-gradient(ellipse 64% 54% at 50% 50%, ${accentGlow} 0%, transparent 68%),
              radial-gradient(ellipse 85% 75% at 50% 35%, #212734 0%, #151922 58%, #0D1017 100%)
            `
            : 'radial-gradient(ellipse 85% 75% at 50% 35%, #161A23 0%, #0E1118 65%, #090B10 100%)',
        }}
      />

      {/* Floor Light Pool reflection beneath the center card */}
      <div
        aria-hidden="true"
        className="fixed left-1/2 -translate-x-1/2 bottom-[13dvh] w-[min(76vw,480px)] h-20 rounded-full blur-2xl pointer-events-none z-[1] transition-opacity duration-500"
        style={{
          opacity: isOn ? 0.65 : 0,
          background:
            'radial-gradient(ellipse at center, rgba(255, 240, 195, 0.22) 0%, rgba(255, 235, 180, 0.05) 55%, transparent 100%)',
        }}
      />

      {/* Real-time 60fps Volumetric Tyndall Rays & Sunlit Dust Motes Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[15]"
      />

      {/* 3D Brushed-Metal Track/Pendant Spotlight Fixture at Top Center */}
      <div
        ref={lampHeadRef}
        aria-hidden="true"
        style={{ top: 'env(safe-area-inset-top)' }}
        className="fixed left-1/2 -translate-x-1/2 z-20 origin-top flex flex-col items-center pointer-events-none select-none"
      >
        {/* Ceiling Canopy Base */}
        <div
          className="w-12 h-2 rounded-b-md shadow-md"
          style={{
            background:
              'linear-gradient(90deg, #1E222B 0%, #434B5C 35%, #2A303C 70%, #171A22 100%)',
          }}
        />
        {/* Suspension Rod & Swivel Yoke */}
        <div
          className="w-1.5 h-3.5"
          style={{
            background: 'linear-gradient(90deg, #222732 0%, #586277 50%, #1C2029 100%)',
          }}
        />
        {/* 3D Cylindrical Anodized Spotlight Housing */}
        <div className="relative w-14 sm:w-16 h-8 rounded-t-lg rounded-b-md shadow-[0_8px_20px_rgba(0,0,0,0.65)] overflow-visible">
          {/* Metallic 3D Cylinder Body with Specular Ridge */}
          <div
            className="w-full h-full rounded-t-lg rounded-b-md border-t border-white/20"
            style={{
              background:
                'linear-gradient(90deg, #161920 0%, #2C3342 22%, #505A6E 42%, #2B3140 68%, #14171E 100%)',
            }}
          >
            {/* Subtle Machined Cooling Grooves */}
            <div className="w-full h-px bg-black/45 mt-1.5" />
            <div className="w-full h-px bg-white/10" />
            <div className="w-full h-px bg-black/45 mt-1" />
          </div>

          {/* Recessed Baffle Rim + Warm Glowing Fresnel Optical Lens */}
          <div
            className="absolute -bottom-1.5 left-1 right-1 h-3 rounded-full border border-black/70 flex items-center justify-center transition-all duration-500"
            style={{
              background: isOn
                ? 'radial-gradient(ellipse at center, #FFFFFF 0%, #FFF3C4 48%, #F5B942 85%, #8A5A10 100%)'
                : 'radial-gradient(ellipse at center, #394050 0%, #1E232D 75%, #12151C 100%)',
              boxShadow: isOn
                ? '0 2px 18px 4px rgba(255, 236, 170, 0.85), 0 0 36px 8px rgba(255, 215, 115, 0.45)'
                : 'inset 0 1px 3px rgba(0,0,0,0.8)',
            }}
          />
        </div>
      </div>
    </>
  );
}
