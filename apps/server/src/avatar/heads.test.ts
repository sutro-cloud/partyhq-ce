import { existsSync } from 'node:fs';
import path from 'node:path';
import { routes } from '@playgiving/shared';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { file, startTestApp, type TestApp } from '../test-helpers.ts';
import { drawHeadSheet } from './heads.ts';

/** A stand-in AI avatar: a dark round head and a scarf on a flat warm background. */
const fakeAvatar = (format: 'png' | 'gif') =>
  sharp({ create: { width: 512, height: 512, channels: 3, background: '#f5c76a' } })
    .composite([
      {
        input: Buffer.from(
          '<svg width="512" height="512"><circle cx="256" cy="210" r="130" fill="#6b3b1f"/><rect x="150" y="330" width="212" height="200" fill="#8b1e2d"/></svg>',
        ),
      },
    ])
    [format]()
    .toBuffer();

/** A busy photo: no flat background to remove. */
const busyPhoto = () =>
  sharp(
    Buffer.from(
      '<svg width="400" height="400"><defs><linearGradient id="g"><stop offset="0" stop-color="#123456"/><stop offset="1" stop-color="#ffcc00"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>',
    ),
  )
    .jpeg()
    .toBuffer();

const pixel = async (png: Buffer, x: number, y: number) => {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return { r: data[i]!, g: data[i + 1]!, b: data[i + 2]!, a: data[i + 3]! };
};

describe('head sheets', () => {
  it('cuts a flat-background avatar into an outlined bust, scarf at the bottom edge', async () => {
    const { image: png, frameMs, cutout } = await drawHeadSheet(await fakeAvatar('gif'));
    expect(cutout).toBe(true);
    expect(frameMs).toHaveLength(1);
    expect(await sharp(png).metadata()).toMatchObject({ width: 192, height: 192, hasAlpha: true });
    expect((await pixel(png, 2, 2)).a).toBeLessThan(8);
    expect((await pixel(png, 96, 70)).a).toBeGreaterThan(245);
    // Just outside the head's edge is the ink outline, not background.
    const column = await Promise.all(Array.from({ length: 40 }, (_, y) => pixel(png, 96, y)));
    expect(column.some((p) => p.a > 245 && p.r < 70 && p.b < 80)).toBe(true);
  });

  it('cuts out a picture whose background is already see-through, despite a stray speck in a corner, and keeps very dark hair', async () => {
    const svg =
      '<svg width="512" height="512"><circle cx="256" cy="210" r="130" fill="#0a0604"/><circle cx="256" cy="250" r="80" fill="#c98b62"/><rect x="150" y="330" width="212" height="200" fill="#8b1e2d"/><rect x="490" y="0" width="22" height="22" fill="#d8d4d2"/></svg>';
    const { image: png, cutout } = await drawHeadSheet(await sharp(Buffer.from(svg)).png().toBuffer());
    expect(cutout).toBe(true);
    expect((await pixel(png, 2, 2)).a).toBeLessThan(8);
    // The near-black hair at the top of the head stays, instead of being cleared as if it were background.
    const hair = await pixel(png, 96, 40);
    expect(hair.a).toBeGreaterThan(245);
    expect(hair.r).toBeLessThan(40);
  });

  it('keeps a picture with no flat background whole, for the round badge', async () => {
    const { image: png, cutout } = await drawHeadSheet(await busyPhoto());
    expect(cutout).toBe(false);
    expect((await pixel(png, 2, 2)).a).toBeGreaterThan(245);
  });
});

describe('POST /api/heads', () => {
  const apps: TestApp[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((a) => a.stop()));
  });

  it('serves a sheet per source, refuses anything that is not an upload, and forgets sheets with their upload', async () => {
    const t = await startTestApp();
    apps.push(t);
    const cookie = t.hostCookie();
    const player = (await t.call(routes.createPlayer, { cookie, body: { name: 'Dee', username: 'dee', pin: '1234' } })).body;
    const avatar = (await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('a.png', 'image/png', await fakeAvatar('png')) }))
      .body;

    const sheets = (
      await t.call(routes.headSheets, { cookie, body: { sources: [avatar.avatarUrl, '/uploads/../../etc/passwd', '/uploads/avatar/missing.gif'] } })
    ).body;
    expect(sheets[0]).toMatchObject({ size: 192, cutout: true, frameMs: [100] });
    expect(sheets.slice(1)).toEqual([null, null]);
    const served = await t.app.inject({ method: 'GET', url: sheets[0].url });
    expect(served.statusCode).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');

    const onDisk = (url: string) => existsSync(path.join(t.config.dataDir, url));
    expect(onDisk(sheets[0].url)).toBe(true);
    await t.call(routes.deletePlayer, { cookie, params: { id: player.id } });
    expect(onDisk(sheets[0].url)).toBe(false);
    expect((await t.call(routes.headSheets, { body: { sources: [avatar.avatarUrl] } })).status).toBe(401);
  });
});
