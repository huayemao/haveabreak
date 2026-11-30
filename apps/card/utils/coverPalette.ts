'use client';

import { useEffect, useState } from 'react';
import { isTauriBuild } from '@/lib/utils';

export interface VibrantPalette {
  /** Deepest corner shadow of the painted gallery wall, e.g. hsl(155, 52%, 9%) */
  wallDeep: string;
  /** Unlit dark gallery wall base color, e.g. hsl(155, 50%, 13%) */
  wallShadow: string;
  /** Soft diagonal outer penumbra of the spotlight cone */
  wallConeEdge: string;
  /** Illuminated body of the spotlight cone on the wall */
  wallLit: string;
  /** Central axis of the spotlight cone */
  wallCore: string;
  /** Outer elliptical light pool around the quote text */
  wallPool: string;
  /** Vivid spotlight hotspot directly behind the quote words */
  wallHotspot: string;
  /** Legacy compatibility aliases */
  highlight: string;
  primary: string;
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

const STORAGE_CACHE_KEY = 'card_cover_palettes_gallery_v8';

// Refined Douban-style fallback hues when cover is unavailable
const FALLBACK_HUES = [149, 208, 14, 182, 348, 32, 224, 165, 258, 95];

const memoryCache = new Map<string, VibrantPalette>();
let storageLoaded = false;

function isCompletePalette(v: unknown): v is VibrantPalette {
  if (!v || typeof v !== 'object') return false;
  const p = v as Partial<VibrantPalette>;
  return !!(
    p.wallDeep &&
    p.wallShadow &&
    p.wallConeEdge &&
    p.wallLit &&
    p.wallCore &&
    p.wallPool &&
    p.wallHotspot &&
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
 * Maps an extracted hue & saturation into a restrained Douban Morandi Matte + Gallery Spotlight palette:
 * - Saturation strictly kept in the calm literary Morandi range [16%..28%] (with extra restraint on
 *   red/orange/magenta hues like 《复活》 -> ~20% dusty rosewood, and green/blue hues like Perfect Days -> ~26% sage)
 * - Unlit wall corners (`wallDeep` / `wallShadow`): deep muted gallery shadow (L = 12%..17%)
 * - Quote hotspot (`wallPool` -> `wallHotspot`): softly illuminated matte wall (L = 40%..46%, slightly lower S
 *   where neutral spotlight light mixes with matte wall paint)
 */
function buildDoubanMattePalette(hue: number, sourceSat = 0.45): VibrantPalette {
  const h = ((Math.round(hue) % 360) + 360) % 360;

  // Balanced Douban matte depth:
  // Shadowed outer wall sits at a grounded L ~ 21%..25%,
  // while the spotlighted quote zone lifts gently to L ~ 39%..45% (rich, calm, never pale or black).
  let litLight = 41;
  let shadowLight = 23;
  if (h >= 55 && h <= 185) {
    litLight = 38;
    shadowLight = 21;
  } else if (h >= 215 && h <= 295) {
    litLight = 43;
    shadowLight = 25;
  }

  const isNeutralCover = sourceSat < 0.08;
  const satRatio = Math.min(1, sourceSat / 0.75);

  let litSat: number;
  if (isNeutralCover) {
    litSat = 9;
  } else if (h <= 32 || h >= 328) {
    litSat = Math.round(21 + satRatio * 7); // 21%..28% deep dusty rosewood
  } else if (h > 32 && h < 95) {
    litSat = Math.round(21 + satRatio * 8); // 21%..29% grounded moss-ochre
  } else {
    litSat = Math.round(25 + satRatio * 10); // 25%..35% classic Douban forest sage / slate
  }

  const shadowSat = isNeutralCover ? 8 : Math.max(17, litSat - 2);
  const hotspotSat = isNeutralCover ? 8 : Math.max(19, litSat - 2);
  const accentSat = isNeutralCover ? 16 : Math.min(54, litSat + 20);

  const wallDeep = `hsl(${h}, ${shadowSat}%, ${shadowLight - 2}%)`;
  const wallShadow = `hsl(${h}, ${shadowSat}%, ${shadowLight}%)`;
  const wallConeEdge = `hsla(${h}, ${litSat}%, ${litLight - 8}%, 0.72)`;
  const wallLit = `hsla(${h}, ${litSat}%, ${litLight - 2}%, 0.92)`;
  const wallCore = `hsla(${h}, ${hotspotSat}%, ${litLight}%, 0.95)`;
  const wallPool = `hsla(${h}, ${hotspotSat}%, ${litLight}%, 0.52)`;
  const wallHotspot = `hsla(${h}, ${hotspotSat}%, ${litLight + 3}%, 0.76)`;

  return {
    wallDeep,
    wallShadow,
    wallConeEdge,
    wallLit,
    wallCore,
    wallPool,
    wallHotspot,
    highlight: `hsl(${h}, ${litSat}%, ${litLight + 2}%)`,
    primary: `hsl(${h}, ${litSat}%, ${litLight - 4}%)`,
    secondary: wallShadow,
    accentSoft: `hsla(${h}, ${accentSat}%, 88%, 0.92)`,
    badgeBg: `hsla(${h}, ${isNeutralCover ? 14 : 42}%, 90%, 0.20)`,
    badgeText: `hsl(${h}, ${isNeutralCover ? 18 : 50}%, 95%)`,
    stageGlow: `hsla(${h}, ${litSat}%, 46%, 0.18)`,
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
const PROD_WEB_ORIGIN =
  process.env.NEXT_PUBLIC_BASE_URL || 'https://break.white-noise.online';

function decodeBlobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image blob'));
    };
    img.src = objectUrl;
  });
}

function loadDataOrBlobImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = url;
  });
}

async function fetchImageViaCors(
  url: string,
  cacheMode: RequestCache = 'no-store',
): Promise<HTMLImageElement> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(url, {
      mode: 'cors',
      cache: cacheMode,
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    if (!blob.size) {
      throw new Error('Empty image blob');
    }
    const img = await decodeBlobToImage(blob);
    // Verify canvas pixel access is untainted
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const ctx = probe.getContext('2d');
    ctx?.drawImage(img, 0, 0, 1, 1);
    ctx?.getImageData(0, 0, 1, 1);
    return img;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pure-Web untainted cover loader (zero native Rust HTTP crates / zero APK bloat!):
 * 1. Uses `fetch(..., { mode: 'cors', cache: 'no-store' })` -> `Blob` to bypass Chromium/Android WebView's
 *    poisoned non-CORS `<img>` cache and Service Worker opaque `status: 0` cache entries.
 * 2. Falls back to Web CORS image proxies (same-origin `/api/card/cover-proxy`, `wsrv.nl`, and
 *    the deployed production `/api/card/cover-proxy`) when third-party image hosts lack CORS headers.
 */
export function loadCoverImageForCanvas(coverUrl: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(coverUrl);
  if (existing) return existing;

  const promise = (async () => {
    if (coverUrl.startsWith('data:') || coverUrl.startsWith('blob:')) {
      return loadDataOrBlobImage(coverUrl);
    }

    // 1. Direct CORS fetch bypassing poisoned `<img>` non-CORS cache
    try {
      return await fetchImageViaCors(coverUrl, 'no-store');
    } catch {
      // Fall through to Web CORS proxy chain for non-CORS hosts
    }

    if (!/^https?:\/\//i.test(coverUrl)) {
      throw new Error('Unsupported cover URL');
    }

    const encoded = encodeURIComponent(coverUrl);
    const inTauriEnv =
      isTauriBuild ||
      (typeof window !== 'undefined' &&
        (Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__) ||
          window.location.protocol === 'tauri:' ||
          window.location.hostname.endsWith('tauri.localhost')));

    const proxyCandidates = inTauriEnv
      ? [
          `${PROD_WEB_ORIGIN.replace(/\/$/, '')}/api/card/cover-proxy?url=${encoded}`,
          `https://wsrv.nl/?url=${encoded}`,
          `https://images.weserv.nl/?url=${encoded}`,
        ]
      : [
          `/api/card/cover-proxy?url=${encoded}`,
          `https://wsrv.nl/?url=${encoded}`,
        ];

    try {
      return await Promise.any(
        proxyCandidates.map((candidate) => fetchImageViaCors(candidate, 'default')),
      );
    } catch {
      throw new Error('Unable to load untainted cover image');
    }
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
