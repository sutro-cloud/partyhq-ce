import type { ThemePalette } from '@playgiving/shared';

/**
 * A theme palette read off a logo. The logo's own hues decide the colours, but every colour is
 * rebuilt at a fixed saturation and lightness for its job, so whatever the AI draws, buttons
 * stay readable against the dark ink and the sky stays bright enough for white titles.
 */

type Hsl = { h: number; s: number; l: number };

function toHsl(r: number, g: number, b: number): Hsl {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: h * 60, s, l };
}

export function hslHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Halfway from hue a to hue b the short way round the colour wheel (so 350° and 10° meet at 0°, not 180°). */
export const midHue = (a: number, b: number) => {
  const delta = ((((b - a) % 360) + 540) % 360) - 180;
  return (a + delta / 2 + 360) % 360;
};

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
    const { h, s, l } = toHsl(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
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
