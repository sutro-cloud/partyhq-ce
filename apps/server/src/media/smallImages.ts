import { existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { uploadUrl } from '../db/mappers.ts';
import type { Uploads } from './uploads.ts';

/**
 * Small versions of player pictures (avatars, reaction faces, photos) for every screen: an
 * animated GIF of about 1 MB becomes an animated WebP of about 80 KB, which looks the same at the
 * sizes the app shows. The originals stay for drawing head sheets and for redrawing.
 *
 * A small picture's path is a pure function of its original's, so the player payload never needs
 * to know whether it has been made yet: the route below makes it on first request.
 */
const VERSION = 1;
/** Big enough for the TV lobby's largest picture on a 4K screen, and a phone's at 3x. */
const SIZE = 256;
const SOURCE = /^(?:avatar|photo)\/[0-9a-f-]{36}\.(?:gif|png|jpe?g|webp)$/;
const SMALL = new RegExp(`^/uploads/small/v${VERSION}/((?:avatar|photo)/[0-9a-f-]{36}\\.(?:gif|png|jpe?g|webp))\\.webp$`);

export const smallPath = (relPath: string): string => `small/v${VERSION}/${relPath}.webp`;

/** The URL screens use for an upload: its small version when it is a player picture. */
export const smallUrl = (relPath: string | null): string | null => (relPath && SOURCE.test(relPath) ? `/uploads/${smallPath(relPath)}` : uploadUrl(relPath));

/** The original upload behind a small picture's URL, or null if the URL is not one. */
export const originalOfSmall = (url: string): string | null => SMALL.exec(url)?.[1] ?? null;

export class SmallImages {
  private readonly making = new Map<string, Promise<void>>();

  constructor(private readonly uploads: Uploads) {}

  /** Makes the small version unless it exists; concurrent asks share one job. */
  ensure(relPath: string): Promise<void> {
    if (existsSync(path.join(this.uploads.dir, smallPath(relPath)))) return Promise.resolve();
    const pending = this.making.get(relPath);
    if (pending) return pending;
    const job = this.make(relPath).finally(() => this.making.delete(relPath));
    this.making.set(relPath, job);
    return job;
  }

  /** Makes the small versions of these pictures one at a time in the background, so screens never wait. */
  warm(relPaths: readonly string[]): void {
    void relPaths
      .filter((relPath) => SOURCE.test(relPath))
      .reduce<Promise<void>>(
        (done, relPath) =>
          done.then(() =>
            this.ensure(relPath).catch((error) => console.warn(`Small picture for ${relPath} failed:`, error instanceof Error ? error.message : error)),
          ),
        Promise.resolve(),
      );
  }

  private async make(relPath: string): Promise<void> {
    const input = await this.uploads.read(relPath);
    const { pages = 1 } = await sharp(input).metadata();
    // Photos come off phones with an EXIF rotation; animations never do.
    const image = pages > 1 ? sharp(input, { animated: true }) : sharp(input).rotate();
    const output = await image.resize(SIZE, SIZE, { fit: 'cover' }).webp({ quality: 70, effort: 4, loop: 0 }).toBuffer();
    const target = path.join(this.uploads.dir, smallPath(relPath));
    await mkdir(path.dirname(target), { recursive: true });
    const partial = `${target}.partial`;
    try {
      await writeFile(partial, output);
      await rename(partial, target);
    } catch (error) {
      await rm(partial, { force: true });
      throw error;
    }
  }
}
