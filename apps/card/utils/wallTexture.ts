'use client';

let cachedWallTextureUrl: string | null = null;
let cachedFinePaperUrl: string | null = null;

/**
 * Generates a crisp retina (256x256 @ 2x) fine archival cotton-paper tooth tile:
 * tactile matte paper grain + ultra-subtle paper pulp micro-fibers, visible on both
 * light and dark cardstock without coarse salt-and-pepper static.
 */
export function getFinePaperTextureUrl(): string {
  if (cachedFinePaperUrl) return cachedFinePaperUrl;
  if (typeof document === 'undefined') return '';

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  let seed = 0x9e3779b9;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const imgData = ctx.createImageData(size, size);
  const pixels = imgData.data;
  const total = size * size;

  for (let i = 0; i < total; i += 1) {
    // 3-sample smooth bell curve for refined cotton paper tooth (distinct yet silky at 2x DPI)
    const v = (rand() + rand() + rand()) / 3 - 0.5;
    const idx = i * 4;
    if (v >= 0) {
      pixels[idx] = 255;
      pixels[idx + 1] = 252;
      pixels[idx + 2] = 246;
      pixels[idx + 3] = Math.min(26, Math.round(v * 76));
    } else {
      pixels[idx] = 14;
      pixels[idx + 1] = 12;
      pixels[idx + 2] = 10;
      pixels[idx + 3] = Math.min(24, Math.round(-v * 70));
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Add subtle organic cotton paper micro-fibers for authentic archival tactile feel
  ctx.lineCap = 'round';
  for (let f = 0; f < 110; f += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 8;
    const angle = rand() * Math.PI * 2;
    const isLight = rand() > 0.48;
    ctx.strokeStyle = isLight
      ? `rgba(255, 252, 246, ${(0.04 + rand() * 0.045).toFixed(3)})`
      : `rgba(14, 12, 10, ${(0.035 + rand() * 0.04).toFixed(3)})`;
    ctx.lineWidth = 0.6 + rand() * 0.55;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  cachedFinePaperUrl = canvas.toDataURL('image/png');
  return cachedFinePaperUrl;
}

export function getMatteWallTextureUrl(): string {
  if (cachedWallTextureUrl) return cachedWallTextureUrl;
  cachedWallTextureUrl = getFinePaperTextureUrl();
  return cachedWallTextureUrl;
}
