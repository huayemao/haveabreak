'use client';

import { useEffect, useState } from 'react';
import { isTauriBuild } from '@/lib/utils';

export interface VibrantPalette {
  /** Douban-style top sunlit matte color, e.g. hsl(149, 28%, 38%) */
  highlight: string;
  /** Douban-style main body matte color, e.g. hsl(149, 29%, 34%) */
  primary: string;
  /** Grounded lower matte shade of the exact same hue, e.g. hsl(149, 30%, 29%) */
  secondary: string;
  /** Book-specific luminous tint for quote mark & metadata dot */
  accentSoft: string;
  /** Book-specific translucent pill background */
  badgeBg: string;
  /** Book-specific crisp light pill text */
  badgeText: string;
  /** Subtle ambient stage glow matching the cover hue */
  stageGlow: string;
}

const STORAGE_CACHE_KEY = 'card_cover_palettes_douban_v3';

// Refined Douban-style fallback hues when cover is unavailable
const FALLBACK_HUES = [149, 208, 14, 182, 348, 32, 224, 165, 258, 95];

const memoryCache = new Map<string, VibrantPalette>();
let storageLoaded = false;

function isCompletePalette(v: unknown): v is VibrantPalette {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<VibrantPalette>;
  return !!(
    p.highlight &&
    p.primary &&
    p.secondary &&
    p.accentSoft &&
    p.badgeBg &&
    p.badgeText &&
    p.stageGlow
  );
}

function loadStorageCache() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (isCompletePalette(v)) {
        memoryCache.set(k, v);
      }
    });
  } catch {
    // Ignore storage read errors
  }
}

function saveToCache(key: string, palette: VibrantPalette) {
  memoryCache.set(key, palette);
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, VibrantPalette> = {};
    // Cap persisted entries at 200
    const entries = Array.from(memoryCache.entries()).slice(-200);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

function hashSeedToHue(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return FALLBACK_HUES[Math.abs(hash) % FALLBACK_HUES.length];
}

/**
 * Maps an extracted hue & saturation into Douban Movie's signature editorial matte color space:
 * - Saturation gently compressed to [24%, 38%] (or [8%, 14%] for true B&W covers)
 * - Lightness anchored around [33%, 36%] (like Perfect Days #3D6852 = hsl(149, 26%, 32%))
 *   with perceptual luminance compensation so yellow/green/cyan hues don't look washed out
 *   and deep blue/purple hues don't look too dark.
 */
function buildDoubanMattePalette(hue: number, sourceSat = 0.45): VibrantPalette {
  const h = ((Math.round(hue) % 360) + 360) % 360;

  // Perceptual lightness balance across the hue wheel:
  // Yellows/greens/cyans (50..190) are naturally bright -> slightly deeper L (32%..34%)
  // Blues/indigos/purples (220..290) are naturally dark -> slightly lifted L (36%..39%)
  let baseLight = 35;
  if (h >= 55 && h <= 185) {
    baseLight = 33;
  } else if (h >= 215 && h <= 295) {
    baseLight = 37;
  }

  const isNeutralCover = sourceSat < 0.08;
  const sat = isNeutralCover
    ? 10
    : Math.round(25 + Math.min(1, sourceSat / 0.75) * 13); // 25%..38%

  const accentSat = isNeutralCover ? 16 : 82;

  return {
    highlight: `hsl(${h}, ${sat}%, ${baseLight + 4}%)`,
    primary: `hsl(${h}, ${sat}%, ${baseLight}%)`,
    secondary: `hsl(${h}, ${Math.min(42, sat + 2)}%, ${baseLight - 4}%)`,
    accentSoft: `hsla(${h}, ${accentSat}%, 84%, 0.85)`,
    badgeBg: `hsla(${h}, ${isNeutralCover ? 16 : 70}%, 88%, 0.22)`,
    badgeText: `hsl(${h}, ${isNeutralCover ? 20 : 88}%, 93%)`,
    stageGlow: `hsla(${h}, ${Math.min(48, sat + 10)}%, 46%, 0.22)`,
  };
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [h * 60, s, l];
}

function extractCoverThemeColor(img: HTMLImageElement): { hue: number; sat: number } | null {
  const size = 40;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // 24 hue buckets (15 deg each). Just like Douban on "Perfect Days":
  // ignore near-black shadows (l < 0.12) & near-white paper/text (l > 0.90),
  // so chromatic theme regions (e.g. green canopy, red dress, blue sky) win cleanly.
  const binWeights = new Float64Array(24);
  const binSinSum = new Float64Array(24);
  const binCosSum = new Float64Array(24);
  const binSatSum = new Float64Array(24);

  let validPixelCount = 0;
  let chromaticPixelCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;

    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (l < 0.11 || l > 0.90) continue;
    validPixelCount += 1;

    if (s < 0.10) continue;
    chromaticPixelCount += 1;

    // Favor clear chromatic tones in [0.18 .. 0.78] lightness
    const midLightWeight = Math.max(0.15, 1 - Math.abs(l - 0.46) * 1.35);
    const weight = Math.pow(s, 1.35) * midLightWeight;
    const bin = Math.min(23, Math.floor(h / 15));
    const rad = (h * Math.PI) / 180;

    binWeights[bin] += weight;
    binSinSum[bin] += Math.sin(rad) * weight;
    binCosSum[bin] += Math.cos(rad) * weight;
    binSatSum[bin] += s * weight;
  }

  // Genuine monochrome B&W cover
  if (validPixelCount > 20 && chromaticPixelCount / validPixelCount < 0.04) {
    return { hue: 210, sat: 0.04 };
  }

  let bestBin = -1;
  let bestScore = 0;
  for (let b = 0; b < 24; b += 1) {
    // Smooth with immediate neighbor bins so hues straddling a 15deg boundary aren't split
    const prev = (b + 23) % 24;
    const next = (b + 1) % 24;
    const smoothed = binWeights[b] + 0.35 * (binWeights[prev] + binWeights[next]);
    if (smoothed > bestScore) {
      bestScore = smoothed;
      bestBin = b;
    }
  }

  if (bestBin === -1 || binWeights[bestBin] <= 0.01) {
    return null;
  }

  const prev = (bestBin + 23) % 24;
  const next = (bestBin + 1) % 24;
  const totalW = binWeights[bestBin] + 0.35 * (binWeights[prev] + binWeights[next]);
  const sinAvg =
    (binSinSum[bestBin] + 0.35 * (binSinSum[prev] + binSinSum[next])) / totalW;
  const cosAvg =
    (binCosSum[bestBin] + 0.35 * (binCosSum[prev] + binCosSum[next])) / totalW;
  const satAvg =
    (binSatSum[bestBin] + 0.35 * (binSatSum[prev] + binSatSum[next])) / totalW;

  let avgHue = (Math.atan2(sinAvg, cosAvg) * 180) / Math.PI;
  if (avgHue < 0) avgHue += 360;

  return { hue: avgHue, sat: satAvg };
}

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();

function loadImageWithCors(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image CORS load failed'));
    img.src = url;
  });
}

/**
 * Loads a cover image with full canvas pixel read access (direct CORS first, then same-origin cover-proxy).
 * Deduplicates concurrent loads so color extraction and white-border cutout share a single network/decode pass.
 */
export function loadCoverImageForCanvas(coverUrl: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(coverUrl);
  if (existing) return existing;

  const promise = (async () => {
    // 1. Direct load for data: URLs or CORS-enabled image CDNs
    try {
      const directImg = await loadImageWithCors(coverUrl);
      const probe = document.createElement('canvas');
      probe.width = 1;
      probe.height = 1;
      const ctx = probe.getContext('2d');
      ctx?.drawImage(directImg, 0, 0, 1, 1);
      ctx?.getImageData(0, 0, 1, 1);
      return directImg;
    } catch {
      // Fall through to native Tauri IPC or Web same-origin proxy
    }

    const isTauriRuntime =
      typeof window !== 'undefined' &&
      ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

    // 2. Native Tauri Rust command (bypasses WebView CORS on desktop & mobile)
    if (isTauriRuntime && /^https?:\/\//i.test(coverUrl)) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const dataUrl = await invoke<string>('fetch_cover_data_url', { url: coverUrl });
        return await loadImageWithCors(dataUrl);
      } catch {
        // Fall through if dev server also has /api/card/cover-proxy
      }
    }

    // 3. Same-origin Next.js cover proxy in Web / PWA / Tauri dev mode
    if (!isTauriBuild && /^https?:\/\//i.test(coverUrl)) {
      const proxyUrl = `/api/card/cover-proxy?url=${encodeURIComponent(coverUrl)}`;
      return loadImageWithCors(proxyUrl);
    }

    throw new Error('Unable to load untainted cover image');
  })();

  promise.catch(() => {
    imagePromiseCache.delete(coverUrl);
  });

  if (imagePromiseCache.size > 120) {
    const oldestKey = imagePromiseCache.keys().next().value;
    if (oldestKey) imagePromiseCache.delete(oldestKey);
  }
  imagePromiseCache.set(coverUrl, promise);
  return promise;
}

export function getInitialVibrantPalette(
  coverUrl: string | undefined,
  seed: string,
): VibrantPalette {
  loadStorageCache();
  const cacheKey = coverUrl || seed;
  const cached = memoryCache.get(cacheKey);
  if (isCompletePalette(cached)) return cached;
  return buildDoubanMattePalette(hashSeedToHue(seed), 0.45);
}

export function useVibrantCoverPalette(
  coverUrl: string | undefined,
  seed: string,
): VibrantPalette {
  loadStorageCache();
  const cacheKey = coverUrl || seed;

  const [extracted, setExtracted] = useState<{
    key: string;
    palette: VibrantPalette;
  } | null>(() => {
    const cached = memoryCache.get(cacheKey);
    return isCompletePalette(cached) ? { key: cacheKey, palette: cached } : null;
  });

  useEffect(() => {
    if (!coverUrl) return;
    if (isCompletePalette(memoryCache.get(coverUrl))) return;

    let cancelled = false;

    const runExtraction = async () => {
      try {
        const img = await loadCoverImageForCanvas(coverUrl);
        const theme = extractCoverThemeColor(img);
        if (!cancelled && theme) {
          const palette = buildDoubanMattePalette(theme.hue, theme.sat);
          saveToCache(coverUrl, palette);
          setExtracted({ key: cacheKey, palette });
          return;
        }
      } catch {
        // Fall through to deterministic Douban-matte fallback
      }

      if (!cancelled) {
        const fallback = buildDoubanMattePalette(hashSeedToHue(seed), 0.45);
        saveToCache(coverUrl, fallback);
        setExtracted({ key: cacheKey, palette: fallback });
      }
    };

    void runExtraction();

    return () => {
      cancelled = true;
    };
  }, [coverUrl, cacheKey, seed]);

  if (extracted && extracted.key === cacheKey) {
    return extracted.palette;
  }
  return getInitialVibrantPalette(coverUrl, seed);
}
