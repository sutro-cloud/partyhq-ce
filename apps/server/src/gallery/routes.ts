import { randomUUID } from 'node:crypto';
import { galleryPhotos, type Db } from '@playgiving/db';
import { GALLERY_MAX_PHOTOS, GALLERY_MAX_SIDE, routes, type GalleryPhoto } from '@playgiving/shared';
import { asc, count, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { uploadUrl } from '../db/mappers.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError, notFound } from '../http-error.ts';

type Row = typeof galleryPhotos.$inferSelect;
const toPhoto = (row: Row): GalleryPhoto => ({ id: row.id as GalleryPhoto['id'], url: uploadUrl(row.path)!, width: row.width, height: row.height });

/**
 * Shrinks a phone photo to a WebP of at most GALLERY_MAX_SIDE pixels on its long side, turned the
 * way the camera held it. The metadata (location included) is left behind.
 */
export async function compressPhoto(bytes: Buffer): Promise<{ bytes: Buffer; width: number; height: number }> {
  try {
    const { data, info } = await sharp(bytes)
      .rotate()
      .resize({ width: GALLERY_MAX_SIDE, height: GALLERY_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: data, width: info.width, height: info.height };
  } catch {
    throw new HttpError(415, "That file isn't a photo the server can read.");
  }
}

const photoCount = (db: Db, roomId: string) => db.select({ n: count() }).from(galleryPhotos).where(eq(galleryPhotos.roomId, roomId)).get()?.n ?? 0;

export function registerGalleryRoutes({ db, uploads, realtime, handle }: Deps): void {
  handle(routes.listGalleryPhotos, ({ roomId }) =>
    db.select().from(galleryPhotos).where(eq(galleryPhotos.roomId, roomId)).orderBy(asc(galleryPhotos.createdAt)).all().map(toPhoto),
  );

  handle(
    routes.uploadGalleryPhoto,
    async ({ body, roomId }) => {
      if (photoCount(db, roomId) >= GALLERY_MAX_PHOTOS) throw new HttpError(409, `A room holds up to ${GALLERY_MAX_PHOTOS} photos. Delete some to add more.`);
      const small = await compressPhoto(await uploads.read(body.relPath));
      const path = await uploads.save('gallery', small.bytes, 'image/webp');
      await uploads.remove(body.relPath);
      const row = db.insert(galleryPhotos).values({ id: randomUUID(), roomId, path, width: small.width, height: small.height }).returning().get();
      realtime.changed(roomId, 'gallery');
      return toPhoto(row);
    },
    { rateLimit: { max: 120, timeWindow: '1 minute' } },
  );

  handle(routes.deleteGalleryPhoto, async ({ id, roomId }) => {
    const row = db.delete(galleryPhotos).where(eq(galleryPhotos.id, id)).returning().get();
    if (!row) throw notFound('Photo');
    await uploads.remove(row.path);
    realtime.changed(roomId, 'gallery');
    return OK;
  });
}
