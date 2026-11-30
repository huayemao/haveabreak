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
const IDB_NAME = 'card_clean_covers_db_v2';
const IDB_STORE = 'covers';

const cleanCache = new Map<string, CleanCoverResult>();
const inflightMap = new Map<string, Promise<CleanCoverResult>>();
let idbPromise: Promise<IDBDatabase | null> | null = null;

function openCleanCoverDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idbPromise;
}

async function readCoverFromIdb(key: string): Promise<CleanCoverResult | null> {
  const db = await openCleanCoverDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = req.result as CleanCoverResult | undefined;
        if (val && typeof val.src === 'string' && typeof val.isSilhouette === 'boolean') {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCoverToIdb(key: string, value: CleanCoverResult): Promise<void> {
  const db = await openCleanCoverDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
  } catch {
    // Ignore storage quota errors
  }
}

function isStrictBorderWhite(r: number, g: number, b: number): boolean {
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  return minC >= 236 && maxC - minC <= 18;
}

function isFloodWhite(r: number, g: number, b: number): boolean {
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  return minC >= 222 && maxC - minC <= 24;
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

  // 4. Clear flooded white pixels & compute 1..4px inward distance ring via BFS
  //    to strip baked-in gray studio drop-shadows (e.g. `static.book345.com` 3D renders
  //    with rgb(175..223) gray shadows around the book and outside white Penguin obi bands).
  const dist = new Uint8Array(totalPixels);
  const dirX = new Int8Array(totalPixels);
  const dirY = new Int8Array(totalPixels);
  let rHead = 0;
  let rTail = 0;

  for (let i = 0; i < totalPixels; i += 1) {
    if (mask[i]) {
      data[i * 4 + 3] = 0;
      queue[rTail++] = i;
    }
  }

  const STEP_DX = [-1, 1, 0, 0];
  const STEP_DY = [0, 0, -1, 1];

  while (rHead < rTail) {
    const curr = queue[rHead++];
    const d = dist[curr];
    if (d >= 4) continue;
    const cx = curr % w;
    const cy = (curr - cx) / w;

    for (let s = 0; s < 4; s += 1) {
      const nx = cx + STEP_DX[s];
      const ny = cy + STEP_DY[s];
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const ni = ny * w + nx;
      if (!mask[ni] && dist[ni] === 0) {
        dist[ni] = d + 1;
        dirX[ni] = d === 0 ? STEP_DX[s] : dirX[curr];
        dirY[ni] = d === 0 ? STEP_DY[s] : dirY[curr];
        queue[rTail++] = ni;
      }
    }
  }

  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const idx = row + x;
      const d = dist[idx];
      if (d < 1 || d > 4) continue;

      const off = idx * 4;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const chroma = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      const stepIn = 6 - d;
      const ix = Math.max(0, Math.min(w - 1, x + dirX[idx] * stepIn));
      const iy = Math.max(0, Math.min(h - 1, y + dirY[idx] * stepIn));
      const ii = iy * w + ix;
      if (mask[ii]) continue;

      const inOff = ii * 4;
      const ir = data[inOff];
      const ig = data[inOff + 1];
      const ib = data[inOff + 2];
      const inLum = 0.299 * ir + 0.587 * ig + 0.114 * ib;

      if (inLum < 175 && chroma <= 26 && lum > inLum + 18) {
        if (lum >= 168) {
          data[off + 3] = 0;
        } else {
          const ratio = Math.max(0, Math.min(1, (168 - lum) / Math.max(18, 168 - inLum)));
          data[off] = ir;
          data[off + 1] = ig;
          data[off + 2] = ib;
          data[off + 3] = Math.round(ratio * 255);
        }
      } else if (d <= 3 && inLum >= 230 && chroma <= 18 && lum >= 170 && lum <= 235) {
        // Neutral gray studio shadow sitting just outside a white obi/belly-band
        data[off + 3] = d <= 2 ? 0 : 48;
      }
    }
  }

  // Trim 1-2px horizontal white-band border protrusions flush with the spine/fore-edge above & below
  const edgeSpan = Math.max(8, Math.floor(w * 0.06));
  const vSpan = Math.max(12, Math.floor(h * 0.07));
  for (let y = vSpan; y < h - vSpan; y += 1) {
    const rowAbove = (y - vSpan) * w;
    const rowBelow = (y + vSpan) * w;
    const row = y * w;
    // Left border alignment
    let leftBoundAbove = 0;
    while (leftBoundAbove < edgeSpan && data[(rowAbove + leftBoundAbove) * 4 + 3] <= 32) {
      leftBoundAbove += 1;
    }
    let leftBoundBelow = 0;
    while (leftBoundBelow < edgeSpan && data[(rowBelow + leftBoundBelow) * 4 + 3] <= 32) {
      leftBoundBelow += 1;
    }
    const leftFlush = Math.min(leftBoundAbove, leftBoundBelow);
    for (let x = 0; x < leftFlush; x += 1) {
      data[(row + x) * 4 + 3] = 0;
    }
    // Right border alignment
    let rightBoundAbove = w - 1;
    while (rightBoundAbove >= w - 1 - edgeSpan && data[(rowAbove + rightBoundAbove) * 4 + 3] <= 32) {
      rightBoundAbove -= 1;
    }
    let rightBoundBelow = w - 1;
    while (rightBoundBelow >= w - 1 - edgeSpan && data[(rowBelow + rightBoundBelow) * 4 + 3] <= 32) {
      rightBoundBelow -= 1;
    }
    const rightFlush = Math.max(rightBoundAbove, rightBoundBelow);
    for (let x = rightFlush + 1; x < w; x += 1) {
      data[(row + x) * 4 + 3] = 0;
    }
  }

  // 5. Keep ONLY the largest 4-connected foreground component (removes 100% of floating shadow specks)
  const comp = new Int32Array(totalPixels);
  let bestCompId = 0;
  let bestCompSize = 0;
  let nextCompId = 0;

  for (let i = 0; i < totalPixels; i += 1) {
    if (data[i * 4 + 3] > 32 && comp[i] === 0) {
      nextCompId += 1;
      comp[i] = nextCompId;
      let cHead = 0;
      let cTail = 0;
      queue[cTail++] = i;

      while (cHead < cTail) {
        const c = queue[cHead++];
        const cx = c % w;
        const cy = (c - cx) / w;
        if (cx > 0) {
          const n = c - 1;
          if (data[n * 4 + 3] > 32 && comp[n] === 0) {
            comp[n] = nextCompId;
            queue[cTail++] = n;
          }
        }
        if (cx < w - 1) {
          const n = c + 1;
          if (data[n * 4 + 3] > 32 && comp[n] === 0) {
            comp[n] = nextCompId;
            queue[cTail++] = n;
          }
        }
        if (cy > 0) {
          const n = c - w;
          if (data[n * 4 + 3] > 32 && comp[n] === 0) {
            comp[n] = nextCompId;
            queue[cTail++] = n;
          }
        }
        if (cy < h - 1) {
          const n = c + w;
          if (data[n * 4 + 3] > 32 && comp[n] === 0) {
            comp[n] = nextCompId;
            queue[cTail++] = n;
          }
        }
      }

      if (cTail > bestCompSize) {
        bestCompSize = cTail;
        bestCompId = nextCompId;
      }
    }
  }

  for (let i = 0; i < totalPixels; i += 1) {
    if (comp[i] !== bestCompId) {
      const alpha = data[i * 4 + 3];
      if (alpha > 32) {
        data[i * 4 + 3] = 0;
      } else if (alpha > 0) {
        const cx = i % w;
        const cy = (i - cx) / w;
        const touchesMain =
          (cx > 0 && comp[i - 1] === bestCompId) ||
          (cx < w - 1 && comp[i + 1] === bestCompId) ||
          (cy > 0 && comp[i - w] === bestCompId) ||
          (cy < h - 1 && comp[i + w] === bestCompId);
        if (!touchesMain) {
          data[i * 4 + 3] = 0;
        }
      }
    }
  }

  // Prune 1px hair spurs & compute tight bounding box
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      const i = row + x;
      const off = i * 4;
      if (data[off + 3] > 0) {
        let nb = 0;
        if (x > 0 && data[(i - 1) * 4 + 3] > 32) nb += 1;
        if (x < w - 1 && data[(i + 1) * 4 + 3] > 32) nb += 1;
        if (y > 0 && data[(i - w) * 4 + 3] > 32) nb += 1;
        if (y < h - 1 && data[(i + w) * 4 + 3] > 32) nb += 1;
        if (nb <= 1) {
          data[off + 3] = 0;
          continue;
        }
      }
      if (data[off + 3] > 24) {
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

  // 6. Tightly crop to the extracted book bounding box and check if silhouette is 3D/angled.
  //    Upright 3D box-set covers like `9787532157129.jpg` have slanted spine corners that leave
  //    ~4%..7% transparent area (`fillRatioInCrop ~ 0.93..0.96`), whereas flat 2D scans are >0.985.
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
  const isSilhouette = fillRatioInCrop < 0.985;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return { src: originalSrc, isSilhouette: false, wasCleaned: false };
  }
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  // Use PNG data URL so Tauri WebViews (Windows/Android/iOS) never block blob: origins under CSP
  const dataUrl = outCanvas.toDataURL('image/png');
  return {
    src: dataUrl,
    isSilhouette,
    wasCleaned: true,
  };
}

function storeCleanResult(key: string, result: CleanCoverResult) {
  if (cleanCache.size >= CACHE_LIMIT) {
    const oldestKey = cleanCache.keys().next().value;
    if (oldestKey) {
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
      // 1. Check persistent IndexedDB cache first (instant offline cutout on Tauri & PWA!)
      const persisted = await readCoverFromIdb(coverUrl);
      if (persisted) {
        storeCleanResult(coverUrl, persisted);
        return persisted;
      }

      // 2. Fetch untainted cover via Web fetch/proxy & run flood-fill white backdrop removal
      const img = await loadCoverImageForCanvas(coverUrl);
      const res = await removeOuterWhiteBackdrop(img, coverUrl);
      storeCleanResult(coverUrl, res);
      void writeCoverToIdb(coverUrl, res);
      return res;
    } catch {
      // Do NOT permanently poison cache on transient offline errors so it retries when online
      return {
        src: coverUrl,
        isSilhouette: false,
        wasCleaned: false,
      };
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
