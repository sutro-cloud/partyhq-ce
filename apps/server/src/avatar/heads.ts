import { mkdirSync } from 'node:fs';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { HeadSheet } from '@playgiving/shared';
import sharp from 'sharp';
import { originalOfSmall } from '../media/smallImages.ts';
import type { Uploads } from '../media/uploads.ts';

/**
 * Head sprite sheets: every avatar (and reaction face) turned, once, into the cartoon head the
 * screens draw on a body, laid out as one WebP strip with a frame per GIF frame. WebP keeps the
 * transparency at about a sixth of a PNG's size, which matters with 20 phones on one Wi-Fi.
 *
 * An AI avatar is a head-and-shoulders portrait on a flat background. The background is
 * flood-filled away from the edges, the coat is trimmed off along a rounded line so the scarf
 * becomes the collar, and the silhouette gets a thick ink outline like a sticker. A picture with
 * no flat background (a photo, a hand-made avatar) is kept whole and marked `cutout: false`, so
 * screens frame it in the round badge instead.
 *
 * Doing this here instead of in the browser matters: decoding a GIF and cutting out its frames
 * took seconds of main-thread time on the TV and on phones, right when a game started.
 */

/** Bump when the drawing changes, so cached sheets are redrawn instead of served stale. */
const VERSION = 3;
const SIZE = 192;
const OUTLINE = 9;
const INK: [number, number, number] = [0x2a, 0x18, 0x38];
/** Long hand-made GIFs are thinned to this many frames. */
const MAX_FRAMES = 24;

const WORK = 256;
/** Colour distance that still counts as background. GIF dithering needs some slack. */
const CLEAR = 30;
/** Up to this distance, pixels on the silhouette edge fade out instead of keeping a halo. */
const FADE = 96;
/** Below this alpha a pixel is see-through: background the image model already removed. */
const SEE_THROUGH = 128;
/** How deep (in WORK pixels) the off-white halo the image model leaves around a see-through background is cleared. */
const HALO = 3;
/** Opaque islands smaller than this (in WORK pixels, 1% of the frame) on a see-through background are leftover specks. */
const SPECK = (WORK * WORK) / 100;
/**
 * The bust keeps everything inside this shape (fractions of the portrait): straight sides down to
 * the centre line, then a half ellipse whose bottom runs through the scarf. Where the chin falls
 * differs from person to person, so the cut never goes near it.
 */
const BUST_CENTER_Y = 0.47;
const BUST_RADIUS_X = 0.45;
const BUST_RADIUS_Y = 0.45;
const BUST_BOTTOM = BUST_CENTER_Y + BUST_RADIUS_Y;

/** Sources must be uploads the screens could show as a head. */
const SOURCE = /^\/uploads\/((?:avatar|photo)\/[0-9a-f-]{36}\.(?:gif|png|jpe?g|webp))$/;

type Rgb = [number, number, number];
type Frame = { rgba: Uint8ClampedArray; ms: number };

function averageColor(data: Uint8ClampedArray, x0: number, y0: number, size: number): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let y = y0; y < y0 + size; y++) {
    for (let x = x0; x < x0 + size; x++) {
      const i = (y * WORK + x) * 4;
      r += data[i]!;
      g += data[i + 1]!;
      b += data[i + 2]!;
    }
  }
  const n = size * size;
  return [r / n, g / n, b / n];
}

const distance = (data: Uint8ClampedArray, i: number, [r, g, b]: Rgb) => Math.hypot(data[i]! - r, data[i + 1]! - g, data[i + 2]! - b);

/** Light and nearly grey: what is left of the white background the image model was asked to remove. */
function offWhite(data: Uint8ClampedArray, i: number): boolean {
  const lo = Math.min(data[i]!, data[i + 1]!, data[i + 2]!);
  return lo > 160 && Math.max(data[i]!, data[i + 1]!, data[i + 2]!) - lo < 36;
}

/** The share of the frame's border pixels that are see-through. */
function seeThroughEdge(data: Uint8ClampedArray): number {
  let clear = 0;
  for (let k = 0; k < WORK; k++) {
    for (const p of [k, (WORK - 1) * WORK + k, k * WORK, k * WORK + WORK - 1]) if (data[p * 4 + 3]! < SEE_THROUGH) clear++;
  }
  return clear / (WORK * 4);
}

/**
 * Clears the background reachable from the picture's edge and trims the coat, in place on a
 * WORK x WORK RGBA frame. Returns the head's horizontal centre, or null with no flat background.
 *
 * Most reaction faces come with the background already see-through, often with a few stray specks
 * of it left near the edge. For those the see-through pixels are the background: comparing colours
 * would read them as black, so a speck in a corner looked like a busy background, and very dark
 * hair would be cleared along with it.
 */
export function cutSilhouette(data: Uint8ClampedArray): number | null {
  const keyed = seeThroughEdge(data) > 0.25;
  let bg: Rgb = [0, 0, 0];
  if (!keyed) {
    const left = averageColor(data, 2, 2, 10);
    const right = averageColor(data, WORK - 12, 2, 10);
    if (Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]) > CLEAR) return null;
    bg = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2];
  }
  const isBackground = (p: number) => (keyed ? data[p * 4 + 3]! < SEE_THROUGH : distance(data, p * 4, bg) < CLEAR);

  const cleared = new Uint8Array(WORK * WORK);
  const queue: number[] = [];
  const visit = (p: number) => {
    if (cleared[p] || !isBackground(p)) return;
    cleared[p] = 1;
    queue.push(p);
  };
  for (let k = 0; k < WORK; k++) {
    visit(k);
    visit((WORK - 1) * WORK + k);
    visit(k * WORK);
    visit(k * WORK + WORK - 1);
  }
  const neighbours = (p: number) => {
    const x = p % WORK;
    return [x > 0 ? p - 1 : -1, x < WORK - 1 ? p + 1 : -1, p >= WORK ? p - WORK : -1, p < WORK * (WORK - 1) ? p + WORK : -1].filter((q) => q >= 0);
  };
  while (queue.length) neighbours(queue.pop()!).forEach(visit);

  // The off-white halo around a see-through background, and any strip of it along the edge, goes too, but
  // only a few pixels deep, so white or grey hair keeps all but its rim.
  if (keyed) {
    let ring = [...Array(WORK * WORK).keys()].filter(
      (p) => !cleared[p] && offWhite(data, p * 4) && (neighbours(p).length < 4 || neighbours(p).some((q) => cleared[q])),
    );
    for (let depth = 0; depth < HALO && ring.length; depth++) {
      ring.forEach((p) => (cleared[p] = 1));
      ring = [...new Set(ring.flatMap(neighbours))].filter((q) => !cleared[q] && offWhite(data, q * 4));
    }
    // Specks floating on their own in the see-through background would each get an ink outline: drop them.
    const seen = new Uint8Array(WORK * WORK);
    for (let start = 0; start < seen.length; start++) {
      if (cleared[start] || seen[start]) continue;
      const island = [start];
      seen[start] = 1;
      for (let k = 0; k < island.length; k++) {
        for (const q of neighbours(island[k]!)) {
          if (!cleared[q] && !seen[q]) {
            seen[q] = 1;
            island.push(q);
          }
        }
      }
      if (island.length < SPECK) island.forEach((q) => (cleared[q] = 1));
    }
  }

  let removed = 0;
  let sumX = 0;
  let count = 0;
  for (let p = 0; p < cleared.length; p++) {
    if (cleared[p]) {
      removed++;
      continue;
    }
    const y = Math.floor(p / WORK);
    if (y > WORK * 0.2 && y < WORK * 0.55) {
      sumX += p % WORK;
      count++;
    }
  }
  const share = removed / cleared.length;
  if (share < 0.12 || share > 0.85 || count === 0) return null;
  const centerX = sumX / count;

  const outside = (x: number, y: number) => {
    const dx = (x - centerX) / (WORK * BUST_RADIUS_X);
    const dy = Math.max(0, (y - WORK * BUST_CENTER_Y) / (WORK * BUST_RADIUS_Y));
    return dx * dx + dy * dy >= 1;
  };
  for (let p = 0; p < cleared.length; p++) {
    const i = p * 4;
    const x = p % WORK;
    const y = Math.floor(p / WORK);
    if (cleared[p] || outside(x, y)) {
      data[i + 3] = 0;
      continue;
    }
    if (keyed) continue;
    const touchesBackground = (x > 0 && cleared[p - 1]) || (x < WORK - 1 && cleared[p + 1]) || cleared[p - WORK] || cleared[p + WORK];
    if (touchesBackground) data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (distance(data, i, bg) - CLEAR) / (FADE - CLEAR))));
  }
  return centerX;
}

/** Places a cut-out WORK frame on a SIZE canvas, scarf at the bottom edge, with the ink outline underneath. */
async function composeCutout(work: Uint8ClampedArray, centerX: number): Promise<Uint8ClampedArray> {
  const fit = (SIZE - OUTLINE * 2) / (WORK * Math.max(2 * BUST_RADIUS_X, BUST_BOTTOM));
  const drawn = Math.round(WORK * fit);
  const scaled = new Uint8ClampedArray(
    await sharp(Buffer.from(work.buffer, work.byteOffset, work.byteLength), { raw: { width: WORK, height: WORK, channels: 4 } })
      .resize(drawn, drawn)
      .raw()
      .toBuffer(),
  );
  const ox = Math.round(SIZE / 2 - centerX * fit);
  const oy = Math.round(SIZE - OUTLINE - WORK * BUST_BOTTOM * fit);

  const alpha = new Float32Array(SIZE * SIZE);
  const out = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < drawn; y++) {
    const ty = oy + y;
    if (ty < 0 || ty >= SIZE) continue;
    for (let x = 0; x < drawn; x++) {
      const tx = ox + x;
      if (tx < 0 || tx >= SIZE) continue;
      const s = (y * drawn + x) * 4;
      const t = ty * SIZE + tx;
      alpha[t] = scaled[s + 3]! / 255;
      out.set(scaled.subarray(s, s + 3), t * 4);
    }
  }

  // The outline is the silhouette pushed out in 16 directions, the same sticker look the screens drew before.
  const offsets = Array.from(
    { length: 16 },
    (_, k) => [Math.round(Math.cos((k / 16) * Math.PI * 2) * OUTLINE), Math.round(Math.sin((k / 16) * Math.PI * 2) * OUTLINE)] as const,
  );
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const t = y * SIZE + x;
      let ink = 0;
      for (const [dx, dy] of offsets) {
        const sx = x - dx;
        const sy = y - dy;
        if (sx >= 0 && sx < SIZE && sy >= 0 && sy < SIZE) ink = Math.max(ink, alpha[sy * SIZE + sx]!);
      }
      const a = alpha[t]!;
      const total = a + ink * (1 - a);
      const i = t * 4;
      if (total <= 0) continue;
      for (let c = 0; c < 3; c++) out[i + c] = (out[i + c]! * a + INK[c]! * ink * (1 - a)) / total;
      out[i + 3] = Math.round(total * 255);
    }
  }
  return out;
}

/** Decodes every frame (thinned to MAX_FRAMES) as a WORK x WORK square crop, with its display time. */
async function decodeFrames(bytes: Buffer): Promise<Frame[]> {
  const meta = await sharp(bytes, { animated: true }).metadata();
  const pages = meta.pages ?? 1;
  const pageHeight = meta.pageHeight ?? meta.height!;
  const width = meta.width!;
  const strip = await sharp(bytes, { animated: true }).ensureAlpha().raw().toBuffer();
  const step = Math.ceil(pages / MAX_FRAMES);
  const frames: Frame[] = [];
  for (let page = 0; page < pages; page++) {
    const ms = meta.delay?.[page] || 100;
    if (page % step !== 0) {
      frames.at(-1)!.ms += ms;
      continue;
    }
    const rgba = await sharp(strip, { raw: { width, height: pageHeight * pages, channels: 4 } })
      .extract({ left: 0, top: page * pageHeight, width, height: pageHeight })
      .resize(WORK, WORK, { fit: 'cover' })
      .raw()
      .toBuffer();
    frames.push({ rgba: new Uint8ClampedArray(rgba), ms });
  }
  return frames;
}

/** Draws the sheet: cut-out busts when every frame has a flat background, the plain picture otherwise. */
export async function drawHeadSheet(bytes: Buffer): Promise<{ image: Buffer; frameMs: number[]; cutout: boolean }> {
  const frames = await decodeFrames(bytes);
  const plain = frames.map((f) => new Uint8ClampedArray(f.rgba));
  const centers = frames.map((f) => cutSilhouette(f.rgba));
  const cutout = centers.every((c) => c !== null);
  const tiles = cutout
    ? await Promise.all(frames.map((f, i) => composeCutout(f.rgba, centers[i]!)))
    : await Promise.all(
        plain.map(
          async (rgba) =>
            new Uint8ClampedArray(
              await sharp(Buffer.from(rgba.buffer), { raw: { width: WORK, height: WORK, channels: 4 } })
                .resize(SIZE, SIZE)
                .raw()
                .toBuffer(),
            ),
        ),
      );

  const sheet = Buffer.alloc(SIZE * tiles.length * SIZE * 4);
  tiles.forEach((tile, i) => {
    for (let y = 0; y < SIZE; y++) {
      Buffer.from(tile.buffer, tile.byteOffset + y * SIZE * 4, SIZE * 4).copy(sheet, (y * SIZE * tiles.length + i * SIZE) * 4);
    }
  });
  const image = await sharp(sheet, { raw: { width: SIZE * tiles.length, height: SIZE, channels: 4 } })
    .webp({ quality: 85, alphaQuality: 90 })
    .toBuffer();
  return { image, frameMs: frames.map((f) => f.ms), cutout };
}

const fileBase = (relPath: string) => `${relPath.replace('/', '-').replace(/\.[^.]+$/, '')}.v${VERSION}`;

/** Draws sheets on demand, caches them next to the uploads, and never draws the same one twice at once. */
export class HeadSheets {
  private readonly dir: string;
  private readonly drawing = new Map<string, Promise<HeadSheet>>();

  constructor(private readonly uploads: Uploads) {
    this.dir = path.join(uploads.dir, 'heads');
    mkdirSync(this.dir, { recursive: true });
  }

  /** The upload path behind a screen URL like `/uploads/avatar/<id>.gif`, or null if it is not a head source. */
  static sourceOf(url: string): string | null {
    return SOURCE.exec(url)?.[1] ?? originalOfSmall(url);
  }

  get(relPath: string): Promise<HeadSheet> {
    const pending = this.drawing.get(relPath);
    if (pending) return pending;
    const job = this.load(relPath).finally(() => this.drawing.delete(relPath));
    this.drawing.set(relPath, job);
    return job;
  }

  /** Deletes sheets drawn by an older VERSION; nothing asks for them any more. */
  async removeStale(): Promise<void> {
    const current = `.v${VERSION}.`;
    const files = await readdir(this.dir).catch(() => []);
    await Promise.all(files.filter((file) => !file.includes(current)).map((file) => rm(path.join(this.dir, file), { force: true })));
  }

  /** Draws a sheet ahead of time, so the first screen to need it finds it ready. */
  warm(relPath: string | null | undefined): void {
    if (relPath && SOURCE.test(`/uploads/${relPath}`))
      void this.get(relPath).catch((error) => console.warn(`Head sheet for ${relPath} failed:`, error instanceof Error ? error.message : error));
  }

  private async load(relPath: string): Promise<HeadSheet> {
    const base = fileBase(relPath);
    const metaPath = path.join(this.dir, `${base}.json`);
    const url = `/uploads/heads/${base}.webp`;
    try {
      const { frameMs, cutout } = JSON.parse(await readFile(metaPath, 'utf8')) as Pick<HeadSheet, 'frameMs' | 'cutout'>;
      return { url, size: SIZE, frameMs, cutout };
    } catch {
      const { image, frameMs, cutout } = await drawHeadSheet(await this.uploads.read(relPath));
      await writeFile(path.join(this.dir, `${base}.webp`), image);
      await writeFile(metaPath, JSON.stringify({ frameMs, cutout }));
      return { url, size: SIZE, frameMs, cutout };
    }
  }
}

/** The cached sheet files drawn from an upload, so deleting the upload can delete them too. */
export const headSheetFiles = (relPath: string): string[] => [`heads/${fileBase(relPath)}.webp`, `heads/${fileBase(relPath)}.json`];
