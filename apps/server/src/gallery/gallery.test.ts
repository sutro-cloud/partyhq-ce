import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { galleryPhotos, hashPin, players, rooms } from '@playgiving/db';
import { GALLERY_MAX_PHOTOS, routes } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Uploads } from '../media/uploads.ts';
import { purgeDeletedRooms } from '../rooms/purge.ts';
import { file, startTestApp, type TestApp } from '../test-helpers.ts';

/** A big landscape phone photo that the camera says to turn a quarter turn (EXIF orientation 6), as phones shoot portraits. */
const phonePhoto = () =>
  sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#3a7bd5' } })
    .jpeg({ quality: 95 })
    .withMetadata({ orientation: 6 })
    .toBuffer();

let t: TestApp;
beforeEach(async () => {
  t = await startTestApp();
});
afterEach(() => t.stop());

const galleryFiles = () => readdirSync(path.join(t.config.dataDir, 'uploads', 'gallery'));

describe('party photos', () => {
  it('keeps only a compressed copy: WebP, upright, at most 1280 pixels, without the original or its metadata', async () => {
    const cookie = t.hostCookie();
    const original = await phonePhoto();
    const { status, body: photo } = await t.call(routes.uploadGalleryPhoto, { cookie, body: file('IMG_0001.jpg', 'image/jpeg', original) });
    expect(status).toBe(200);
    expect(photo).toMatchObject({ width: 853, height: 1280 });
    expect(photo.url).toMatch(/^\/uploads\/gallery\/[0-9a-f-]{36}\.webp$/);
    expect(galleryFiles()).toEqual([path.basename(photo.url)]);

    const served = await t.app.inject({ method: 'GET', url: photo.url });
    const meta = await sharp(served.rawPayload).metadata();
    expect(meta).toMatchObject({ format: 'webp', width: 853, height: 1280 });
    expect(meta.exif).toBeUndefined();
    expect(served.rawPayload.length).toBeLessThan(original.length / 4);

    expect((await t.call(routes.listGalleryPhotos, { cookie })).body).toEqual([photo]);
  });

  it('lets players see the photos but only the host add or delete them', async () => {
    const host = t.hostCookie();
    t.db
      .insert(players)
      .values({ id: randomUUID(), roomId: t.roomId, name: 'Guest', username: 'guest', pinHash: await hashPin('1234'), role: 'player' })
      .run();
    const guest = t.cookieFor('guest');
    expect((await t.call(routes.uploadGalleryPhoto, { cookie: guest, body: file('a.jpg', 'image/jpeg', await phonePhoto()) })).status).toBe(403);
    expect(galleryFiles()).toEqual([]);

    const photo = (await t.call(routes.uploadGalleryPhoto, { cookie: host, body: file('a.jpg', 'image/jpeg', await phonePhoto()) })).body;
    expect((await t.call(routes.listGalleryPhotos, { cookie: guest })).body).toHaveLength(1);
    expect((await t.call(routes.deleteGalleryPhoto, { cookie: guest, params: { id: photo.id } })).status).toBe(403);

    expect((await t.call(routes.deleteGalleryPhoto, { cookie: host, params: { id: photo.id } })).status).toBe(200);
    expect((await t.call(routes.listGalleryPhotos, { cookie: host })).body).toEqual([]);
    expect(galleryFiles()).toEqual([]);
  });

  it('refuses a file that is not a readable photo and keeps nothing of it', async () => {
    const { status } = await t.call(routes.uploadGalleryPhoto, { cookie: t.hostCookie(), body: file('fake.jpg', 'image/jpeg', 'not really a jpeg') });
    expect(status).toBe(415);
    expect(galleryFiles()).toEqual([]);
  });

  it(`stops at ${GALLERY_MAX_PHOTOS} photos a room`, async () => {
    const cookie = t.hostCookie();
    const tiny = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } })
      .png()
      .toBuffer();
    // All but the last photo go straight into the table: uploading hundreds would only test the upload rate limit.
    for (let i = 0; i < GALLERY_MAX_PHOTOS - 1; i++)
      t.db
        .insert(galleryPhotos)
        .values({ id: randomUUID(), roomId: t.roomId, path: `gallery/filler-${i}.webp`, width: 4, height: 4 })
        .run();
    expect((await t.call(routes.uploadGalleryPhoto, { cookie, body: file('a.png', 'image/png', tiny) })).status).toBe(200);
    const over = await t.call(routes.uploadGalleryPhoto, { cookie, body: file('a.png', 'image/png', tiny) });
    expect(over.status).toBe(409);
    // The refused upload leaves no file behind: only the one that got in is on disk.
    expect(galleryFiles()).toHaveLength(1);
  });

  it('goes with its room', async () => {
    const photo = (await t.call(routes.uploadGalleryPhoto, { cookie: t.hostCookie(), body: file('a.jpg', 'image/jpeg', await phonePhoto()) })).body;
    const onDisk = path.join(t.config.dataDir, photo.url);
    expect(existsSync(onDisk)).toBe(true);
    t.db.update(rooms).set({ deletedAt: Date.now() }).where(eq(rooms.id, t.roomId)).run();
    await purgeDeletedRooms(t.db, new Uploads(path.join(t.config.dataDir, 'uploads')));
    expect(existsSync(onDisk)).toBe(false);
  });
});
