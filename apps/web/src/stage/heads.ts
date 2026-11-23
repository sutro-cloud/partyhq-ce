import { routes, type HeadSheet } from '@playgiving/shared';
import { call } from '../api/client.ts';
import { INK, lighten } from '../lib/color.ts';
import { initials } from '../lib/text.ts';

/**
 * Heads for characters, from the sheets the server draws once per avatar (see `heads.ts` on the
 * server). A sheet is one image strip, so a screen only decodes one image per head, off the main
 * thread, and slices it; it never decodes GIFs or cuts heads out itself.
 */

const TAU = Math.PI * 2;

/**
 * A head as one strip image: frame i is the `size`-pixel square at x = i * size, shown for
 * `frameMs[i]`. One image per head means one GPU upload per head in the game scenes. A cut-out
 * bust has its scarf at the bottom edge; anything else is the round badge.
 */
export type BakedHead = { strip: CanvasImageSource; size: number; frameMs: number[]; cutout: boolean };

/**
 * Sheet descriptions, by avatar URL, for the life of the page. Only the small description is
 * kept: the image itself stays in the browser's HTTP cache, so memory does not grow with every
 * reaction face the TV has shown.
 */
const sheets = new Map<string, Promise<HeadSheet | null>>();
let waiting: { url: string; resolve: (sheet: HeadSheet | null) => void }[] = [];

/** Every head asked for in the same tick goes in one request, so a whole cast is one round trip. */
function sheetFor(url: string): Promise<HeadSheet | null> {
  let sheet = sheets.get(url);
  if (!sheet) {
    sheet = new Promise((resolve) => {
      if (waiting.length === 0) setTimeout(flush, 0);
      waiting.push({ url, resolve });
    });
    sheets.set(url, sheet);
  }
  return sheet;
}

async function flush() {
  const batch = waiting;
  waiting = [];
  try {
    const found = await call(routes.headSheets, { body: { sources: batch.map((b) => b.url) } });
    batch.forEach((b, i) => b.resolve(found[i] ?? null));
  } catch {
    // Offline or the server hiccuped: forget these so the next screen asks again, and draw badges for now.
    batch.forEach((b) => {
      sheets.delete(b.url);
      b.resolve(null);
    });
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = url;
  return image.decode().then(
    () => image,
    () => null,
  );
}

/** Round badges for each frame of `picture` (or one with the player's initials), side by side on one strip. */
function bakeBadges(picture: { image: HTMLImageElement; frames: number } | null, name: string, color: string, size: number): HTMLCanvasElement {
  const frames = picture?.frames ?? 1;
  const strip = document.createElement('canvas');
  strip.width = size * frames;
  strip.height = size;
  const g = strip.getContext('2d')!;
  for (let i = 0; i < frames; i++) {
    g.save();
    g.translate(i * size, 0);
    drawBadge(g, picture && { image: picture.image, x: i * size }, name, color, size);
    g.restore();
  }
  return strip;
}

/** The round badge: ink outline, team ring, and the cropped picture or the player's initials. */
function drawBadge(g: CanvasRenderingContext2D, picture: { image: HTMLImageElement; x: number } | null, name: string, color: string, size: number): void {
  const mid = size / 2;
  const disc = (radius: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(mid, mid, radius, 0, TAU);
    g.fill();
  };
  disc(mid, INK);
  disc(mid - 8, color);
  disc(mid - 21, INK);

  const face = mid - 25;
  g.save();
  g.beginPath();
  g.arc(mid, mid, face, 0, TAU);
  g.clip();
  if (picture) {
    g.drawImage(picture.image, picture.x, 0, size, size, mid - face, mid - face, face * 2, face * 2);
  } else {
    g.fillStyle = lighten(color, 0.62);
    g.fillRect(0, 0, size, size);
    g.fillStyle = INK;
    g.font = `${face * 0.95}px "Lilita One", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initials(name), mid, mid + face * 0.06);
  }
  g.restore();
}

const BADGE_PX = 192;

/**
 * Fetches and decodes heads before they are needed (the overview does this for the game about to
 * start), so starting a game does not wait on the network while the countdown runs.
 */
export function prefetchHeads(urls: (string | null)[]): void {
  for (const url of urls) if (url) void sheetFor(url).then((sheet) => sheet && loadImage(sheet.url));
}

/** A player's head for an avatar or reaction-face URL; the initials badge when there is no picture or it cannot load. */
export async function bakeHead(url: string | null, name: string, color: string): Promise<BakedHead> {
  const sheet = url ? await sheetFor(url) : null;
  const image = sheet ? await loadImage(sheet.url) : null;
  if (!sheet || !image) return { strip: bakeBadges(null, name, color, BADGE_PX), size: BADGE_PX, frameMs: [0], cutout: false };
  const strip = sheet.cutout ? image : bakeBadges({ image, frames: sheet.frameMs.length }, name, color, sheet.size);
  return { strip, size: sheet.size, frameMs: sheet.frameMs, cutout: sheet.cutout };
}
