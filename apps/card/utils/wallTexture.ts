'use client';

let cachedWallTextureUrl: string | null = null;

/**
 * Generates a seamless 256x256 retina (128x128 CSS px) matte mineral-plaster wall texture tile.
 * Uses deterministic PRNG + tileable multi-scale heightmap + top-down Lambertian micro-relief
 * so illuminated cards feel like real matte roller-painted gallery walls instead of smooth metal.
 */
export function getMatteWallTextureUrl(): string {
  if (cachedWallTextureUrl) return cachedWallTextureUrl;
  if (typeof document === 'undefined') return '';

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deterministic fast hash PRNG (Mulberry32)
  let seed = 0x6d2b79f5;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const total = size * size;
  const fine = new Float32Array(total);
  const coarse = new Float32Array(total);

  for (let i = 0; i < total; i += 1) {
    // Box-Muller-like sum of uniforms for natural organic Gaussian mineral grain
    fine[i] = (rand() + rand() + rand()) / 3 - 0.5;
    coarse[i] = rand() - 0.5;
  }

  // Tileable 2-pass box blur on `coarse` to create soft matte paint-roller plaster stipple
  const temp = new Float32Array(total);
  const blurRadius = 2;
  const span = blurRadius * 2 + 1;

  for (let pass = 0; pass < 2; pass += 1) {
    // Horizontal wrap blur
    for (let y = 0; y < size; y += 1) {
      const row = y * size;
      for (let x = 0; x < size; x += 1) {
        let sum = 0;
        for (let dx = -blurRadius; dx <= blurRadius; dx += 1) {
          sum += coarse[row + ((x + dx + size) % size)];
        }
        temp[row + x] = sum / span;
      }
    }
    // Vertical wrap blur
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0;
        for (let dy = -blurRadius; dy <= blurRadius; dy += 1) {
          sum += temp[((y + dy + size) % size) * size + x];
        }
        coarse[y * size + x] = sum / span;
      }
    }
  }

  // Combine fine dry chalk pigment (60%) + soft plaster tooth (40%) into heightmap
  const height = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    height[i] = fine[i] * 0.58 + coarse[i] * 1.65;
  }

  // Compute top-down raking-light micro-relief (overhead spotlight catches upper grain edges)
  const imgData = ctx.createImageData(size, size);
  const pixels = imgData.data;

  for (let y = 0; y < size; y += 1) {
    const yAbove = ((y - 1 + size) % size) * size;
    const yBelow = ((y + 1) % size) * size;
    const row = y * size;

    for (let x = 0; x < size; x += 1) {
      const xLeft = (x - 1 + size) % size;
      const xRight = (x + 1) % size;

      // Overhead light normal derivative (primarily -dY from ceiling lamp + slight dX)
      const slopeY = height[row + x] - height[yAbove + x];
      const slopeY2 = height[yBelow + x] - height[row + x];
      const microSlope = (slopeY - slopeY2) * 0.52 + (height[row + x] - height[row + xLeft]) * 0.12 + (height[row + xRight] - height[row + x]) * -0.12;
      const diffuseScatter = fine[row + x] * 0.28;
      const val = microSlope + diffuseScatter;

      const idx = (row + x) * 4;
      if (val >= 0) {
        // Warm-chalk mineral micro-highlight (brightens slightly rather than darkening)
        pixels[idx] = 255;
        pixels[idx + 1] = 254;
        pixels[idx + 2] = 250;
        pixels[idx + 3] = Math.min(24, Math.round(val * 64));
      } else {
        // Gentle matte pore micro-shadow (kept light so it never muddies the wall color)
        pixels[idx] = 18;
        pixels[idx + 1] = 20;
        pixels[idx + 2] = 24;
        pixels[idx + 3] = Math.min(18, Math.round(-val * 46));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  cachedWallTextureUrl = canvas.toDataURL('image/png');
  return cachedWallTextureUrl;
}
