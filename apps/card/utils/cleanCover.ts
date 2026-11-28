'use client';

import { useEffect, useState } from 'react';
import { loadCoverImageForCanvas } from './coverPalette';

export interface CleanCoverResult {
  /** Cleaned object URL (transparent PNG) if white margin/backdrop was removed, else original URL */
  src: string;
  /** True when the remaining book shape is non-rectangular (e.g. 3D angled book silhouette) */
  isSilhouette: boolean;
  /** True when any white margin/backdrop was stripped */
  wasCleaned: boolean;
}

const MAX_PROCESS_DIM = 380;
const CACHE_LIMIT = 150;

const cleanCache = new Map<string, CleanCoverResult>();
const inflightMap = new Map<string, Promise<CleanCoverResult>>();

function isStrictBorderWhite(r: number, g: number, b: number): boolean {
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  return minC >= 236 && maxC - minC <= 18;
}

function isFloodWhite(r: number, g: number, b: number): boolean {
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  return minC >= 224 && maxC - minC <= 24;
}

function canvasToObjectUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      },
      'image/png',
    );
  });
}

async function removeOuterWhiteBackdrop(
  img: HTMLImageElement,
  originalSrc: string,
): Promise<CleanCoverResult> {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW < 16 || natH < 16) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  const scale = Math.min(1, MAX_PROCESS_DIM / Math.max(natW, natH));
  const w = Math.max(16, Math.round(natW * scale));
  const h = Math.max(16, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const totalPixels = w * h;

  // 1. Fast perimeter check: bail out in <0.05ms if edges aren't white studio backdrop
  let perimeterTotal = 0;
  let perimeterWhite = 0;
  for (let x = 0; x < w; x += 1) {
    const topOff = x * 4;
    const botOff = ((h - 1) * w + x) * 4;
    perimeterTotal += 2;
    if (isStrictBorderWhite(data[topOff], data[topOff + 1], data[topOff + 2])) perimeterWhite += 1;
    if (isStrictBorderWhite(data[botOff], data[botOff + 1], data[botOff + 2])) perimeterWhite += 1;
  }
  for (let y = 1; y < h - 1; y += 1) {
    const leftOff = y * w * 4;
    const rightOff = (y * w + (w - 1)) * 4;
    perimeterTotal += 2;
    if (isStrictBorderWhite(data[leftOff], data[leftOff + 1], data[leftOff + 2])) perimeterWhite += 1;
    if (isStrictBorderWhite(data[rightOff], data[rightOff + 1], data[rightOff + 2])) perimeterWhite += 1;
  }

  if (perimeterWhite / perimeterTotal < 0.16) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  // 2. 4-connected BFS flood fill from perimeter white seeds using flat TypedArrays
  const mask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (idx: number) => {
    if (mask[idx]) return;
    const off = idx * 4;
    if (data[off + 3] < 20 || isStrictBorderWhite(data[off], data[off + 1], data[off + 2])) {
      mask[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < w; x += 1) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y += 1) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % w;
    const cy = (curr - cx) / w;

    if (cx > 0) {
      const n = curr - 1;
      if (!mask[n]) {
        const off = n * 4;
        if (data[off + 3] < 20 || isFloodWhite(data[off], data[off + 1], data[off + 2])) {
          mask[n] = 1;
          queue[qTail++] = n;
        }
      }
    }
    if (cx < w - 1) {
      const n = curr + 1;
      if (!mask[n]) {
        const off = n * 4;
        if (data[off + 3] < 20 || isFloodWhite(data[off], data[off + 1], data[off + 2])) {
          mask[n] = 1;
          queue[qTail++] = n;
        }
      }
    }
    if (cy > 0) {
      const n = curr - w;
      if (!mask[n]) {
        const off = n * 4;
        if (data[off + 3] < 20 || isFloodWhite(data[off], data[off + 1], data[off + 2])) {
          mask[n] = 1;
          queue[qTail++] = n;
        }
      }
    }
    if (cy < h - 1) {
      const n = curr + w;
      if (!mask[n]) {
        const off = n * 4;
        if (data[off + 3] < 20 || isFloodWhite(data[off], data[off + 1], data[off + 2])) {
          mask[n] = 1;
          queue[qTail++] = n;
        }
      }
    }
  }

  const floodedCount = qTail;
  const floodedRatio = floodedCount / totalPixels;

  // Need meaningful margin removal (>1.2%) but must NOT eat genuine minimalist white-paper covers
  if (floodedRatio < 0.012 || floodedRatio > 0.56) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  // 3. Guard inner book core [26%..74% x 24%..76%]: if flood invaded the book's center,
  //    the cover design itself is white paper -> keep original rectangular cover intact!
  const coreX0 = Math.floor(w * 0.26);
  const coreX1 = Math.ceil(w * 0.74);
  const coreY0 = Math.floor(h * 0.24);
  const coreY1 = Math.ceil(h * 0.76);
  let coreTotal = 0;
  let coreFlooded = 0;
  for (let y = coreY0; y < coreY1; y += 1) {
    const row = y * w;
    for (let x = coreX0; x < coreX1; x += 1) {
      coreTotal += 1;
      if (mask[row + x]) coreFlooded += 1;
    }
  }
  if (coreTotal > 0 && coreFlooded / coreTotal > 0.08) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  // 4. Clear flooded pixels & perform 2px edge color-decontamination + alpha feathering
  //    so slanted 3D book edges have zero 1px white JPEG staircase halo.
  for (let i = 0; i < totalPixels; i += 1) {
    if (mask[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const idx = row + x;
      if (mask[idx]) continue;

      // Check 8-neighborhood for adjacent flooded backdrop
      let touchesBg = false;
      let inwardIdx = -1;

      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          if (mask[ny * w + nx]) {
            touchesBg = true;
            // Step 2px in the opposite (inward) direction to sample clean book color
            const ix = x - dx * 2;
            const iy = y - dy * 2;
            if (ix >= 0 && ix < w && iy >= 0 && iy < h && !mask[iy * w + ix]) {
              inwardIdx = iy * w + ix;
            }
          }
        }
      }

      const off = idx * 4;
      if (touchesBg) {
        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (inwardIdx !== -1) {
          const inOff = inwardIdx * 4;
          const ir = data[inOff];
          const ig = data[inOff + 1];
          const ib = data[inOff + 2];
          const inLum = 0.299 * ir + 0.587 * ig + 0.114 * ib;

          if (lum > inLum + 6 && lum > 175) {
            const denom = Math.max(16, 250 - inLum);
            const alpha = Math.max(0, Math.min(1, (250 - lum) / denom));
            // Decontaminate white fringe using clean inward book pigment
            data[off] = ir;
            data[off + 1] = ig;
            data[off + 2] = ib;
            data[off + 3] = Math.round(alpha * 255);
          }
        } else if (lum > 215) {
          const alpha = Math.max(0, Math.min(1, (248 - lum) / 36));
          data[off + 3] = Math.round(alpha * 255);
        }
      }

      if (data[off + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX + 8 || maxY <= minY + 8) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }

  ctx.putImageData(imageData, 0, 0);

  // 5. Tightly crop to the extracted book bounding box and check if silhouette is angled/3D
  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  let opaqueInCrop = 0;
  for (let y = minY; y <= maxY; y += 1) {
    const row = y * w;
    for (let x = minX; x <= maxX; x += 1) {
      if (data[(row + x) * 4 + 3] > 128) {
        opaqueInCrop += 1;
      }
    }
  }
  const fillRatioInCrop = opaqueInCrop / (cropW * cropH);
  const isSilhouette = fillRatioInCrop < 0.94;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  const objectUrl = await canvasToObjectUrl(outCanvas);
  return {
    src: objectUrl,
    isSilhouette,
    wasCleaned: true,
  };
}

function storeCleanResult(key: string, result: CleanCoverResult) {
  if (cleanCache.size >= CACHE_LIMIT) {
    const oldestKey = cleanCache.keys().next().value;
    if (oldestKey) {
      const oldVal = cleanCache.get(oldestKey);
      if (oldVal?.wasCleaned && oldVal.src.startsWith('blob:')) {
        URL.revokeObjectURL(oldVal.src);
      }
      cleanCache.delete(oldestKey);
    }
  }
  cleanCache.set(key, result);
}

export function processBookCover(coverUrl: string): Promise<CleanCoverResult> {
  const cached = cleanCache.get(coverUrl);
  if (cached) return Promise.resolve(cached);

  const existing = inflightMap.get(coverUrl);
  if (existing) return existing;

  const task = (async (): Promise<CleanCoverResult> => {
    try {
      const img = await loadCoverImageForCanvas(coverUrl);
      const res = await removeOuterWhiteBackdrop(img, coverUrl);
      storeCleanResult(coverUrl, res);
      return res;
    } catch {
      const fallback: CleanCoverResult = {
        src: coverUrl,
        isSilhouette: false,
        wasCleaned: false,
      };
      storeCleanResult(coverUrl, fallback);
      return fallback;
    } finally {
      inflightMap.delete(coverUrl);
    }
  })();

  inflightMap.set(coverUrl, task);
  return task;
}

export function useCleanBookCover(coverUrl: string | undefined): CleanCoverResult {
  const [resolved, setResolved] = useState<{
    key: string;
    result: CleanCoverResult;
  } | null>(() => {
    if (!coverUrl) return null;
    const cached = cleanCache.get(coverUrl);
    return cached ? { key: coverUrl, result: cached } : null;
  });

  useEffect(() => {
    if (!coverUrl) return;
    if (cleanCache.has(coverUrl)) return;

    let cancelled = false;
    processBookCover(coverUrl).then((result) => {
      if (!cancelled) {
        setResolved({ key: coverUrl, result });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  if (!coverUrl) {
    return { src: '', isSilhouette: false, wasCleaned: false };
  }
  if (resolved && resolved.key === coverUrl) {
    return resolved.result;
  }
  const syncCached = cleanCache.get(coverUrl);
  if (syncCached) return syncCached;

  return { src: coverUrl, isSilhouette: false, wasCleaned: false };
}
