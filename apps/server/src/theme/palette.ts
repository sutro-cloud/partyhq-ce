import { hslHex, midHue, rgbToHsl, type ThemePalette } from '@playgiving/shared';

/**
 * A theme palette read off a logo. The logo's own hues decide the colours, but every colour is
 * rebuilt at a fixed saturation and lightness for its job, so whatever the AI draws, buttons
 * stay readable against the dark ink and the sky stays bright enough for white titles.
 */

const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** The logo's three most present, clearly different hues, strongest first. */
export function dominantHues(rgba: Uint8Array | Uint8ClampedArray): number[] {
  const BINS = 36;
  const weight = new Float64Array(BINS);
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3]! < 200) continue;
    const { h, s, l } = rgbToHsl(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    // Outlines, shadows, and highlights say nothing about the colour scheme.
    if (s < 0.25 || l < 0.15 || l > 0.9) continue;
    weight[Math.floor(h / (360 / BINS)) % BINS]! += s;
  }
  const smooth = Array.from({ length: BINS }, (_, b) => weight[(b + BINS - 1) % BINS]! * 0.5 + weight[b]! + weight[(b + 1) % BINS]! * 0.5);
  const ranked = smooth.map((w, b) => ({ w, h: (b + 0.5) * (360 / BINS) })).sort((a, b) => b.w - a.w);
  const picked: number[] = [];
  for (const { w, h } of ranked) {
    if (w <= 0 || picked.length === 3) break;
    if (picked.every((p) => hueGap(p, h) >= 40)) picked.push(h);
  }
  // A logo with one colour (or none) still gets a full scheme: complementary hues fill in.
  const base = picked[0] ?? 28;
  while (picked.length < 3) picked.push(base + (picked.length === 1 ? 150 : 210));
  return picked;
}

export function paletteFromHues([main, second, third]: number[]): ThemePalette {
  const primary = hslHex(main!, 0.85, 0.55);
  const highlight = hslHex(second!, 0.92, 0.62);
  const pop = hslHex(third!, 0.78, 0.52);
  const fresh = hslHex(second!, 0.62, 0.46);
  const panel = hslHex(third!, 0.68, 0.55);
  return {
    sky: [hslHex(main!, 0.6, 0.38), hslHex(main!, 0.62, 0.52), hslHex(midHue(main!, second!), 0.68, 0.7), hslHex(second!, 0.85, 0.85)],
    primary,
    primaryDeep: hslHex(main!, 0.88, 0.42),
    highlight,
    pop,
    fresh,
    panel,
    panelDeep: hslHex(third!, 0.72, 0.42),
    confetti: [primary, highlight, pop, fresh, panel],
  };
}

export const paletteFromLogo = (rgba: Uint8Array | Uint8ClampedArray): ThemePalette => paletteFromHues(dominantHues(rgba));
