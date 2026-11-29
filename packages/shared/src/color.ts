/**
 * Colour maths for themes, shared by the server, which builds a custom theme's palette from its logo, and the host's
 * colour editor, which previews the same palette the server will save.
 */

type Hsl = { h: number; s: number; l: number };

/** Hue in degrees, saturation and lightness from 0 to 1, from 0–255 channels. */
export function rgbToHsl(r: number, g: number, b: number): Hsl {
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

function hexToHsl(hex: string): Hsl {
  const value = Number.parseInt(hex.slice(1), 16);
  return rgbToHsl((value >> 16) & 255, (value >> 8) & 255, value & 255);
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

/** The signed turn from hue a to hue b the short way round the colour wheel, from -180° to 180°. */
const hueTurn = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

/** Halfway from hue a to hue b the short way round the colour wheel (so 350° and 10° meet at 0°, not 180°). */
export const midHue = (a: number, b: number) => (a + hueTurn(a, b) / 2 + 360) % 360;

/** Below this saturation a colour is a grey, and its hue means nothing. */
const GREY = 0.05;

/**
 * A colour part of the way from `a` (t = 0) to `b` (t = 1), blended in hue, saturation, and lightness, the short way
 * round the wheel, as a custom theme's sky is built. A grey end takes the other end's hue, so white to blue stays blue.
 */
export function blendColors(a: string, b: string, t: number): string {
  const [from, to] = [hexToHsl(a), hexToHsl(b)];
  const fromHue = from.s < GREY ? to.h : from.h;
  const toHue = to.s < GREY ? from.h : to.h;
  return hslHex(fromHue + hueTurn(fromHue, toHue) * t, from.s + (to.s - from.s) * t, from.l + (to.l - from.l) * t);
}

/**
 * The darker shade a theme pairs with an accent the host picked (`primaryDeep` with `primary`, `panelDeep` with
 * `panel`): the same hue, a little richer, 13 points darker, the step `paletteFromHues` takes between the two.
 */
export function deepShade(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return hslHex(h, Math.min(1, s + 0.03), Math.max(0, l - 0.13));
}
