export interface QuoteWindowTypographyMetrics {
  /** 0 for medium/long quotes (>= 78 units) -> 1 for very short quotes (<= 22 units) */
  shortness: number;
  /** Horizontal padding inside the quote film window, in % of card width (cqw) */
  winPadXCqw: number;
  /** Vertical padding inside the quote film window, in % of card width (cqw) */
  winPadYCqw: number;
  /** Minimum quote font size as a fraction of card width */
  minFontCardRatio: number;
  /** Maximum quote font size as a fraction of card width */
  maxFontCardRatio: number;
}

export function computeQuoteVisualUnits(content: string): number {
  const trimmed = content.trim();
  if (!trimmed) return 0;
  let units = 0;
  for (const ch of Array.from(trimmed)) {
    if (ch === '\n') {
      units += 14;
    } else if ((ch.codePointAt(0) ?? 0) <= 0x00ff) {
      units += 0.55;
    } else {
      units += 1;
    }
  }
  return units;
}

/**
 * Shared layout & typography metrics for both DOM `QuoteCard` and Canvas/SVG exporter:
 * - Short quotes smoothly gain generous 4-direction padding inside the film window
 * - Caps max font size to an understated editorial scale (~6.2% of card width, ~22px on a 356px card)
 */
export function getQuoteWindowMetrics(content: string): QuoteWindowTypographyMetrics {
  const units = computeQuoteVisualUnits(content);
  const raw = (78 - units) / (78 - 22);
  const shortness = Math.min(1, Math.max(0, raw));

  return {
    shortness,
    winPadXCqw: 5.4 + shortness * 4.2, // 5.4cqw -> 9.6cqw
    winPadYCqw: 4.8 + shortness * 4.4, // 4.8cqw -> 9.2cqw
    minFontCardRatio: 0.0385, // ~13.9px on a 360px card
    maxFontCardRatio: 0.062,  // ~22.3px on a 360px card
  };
}
