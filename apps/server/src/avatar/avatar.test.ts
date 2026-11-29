import { existsSync } from 'node:fs';
import path from 'node:path';
import { REACTION_KEYS, routes } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../app.ts';
import { players } from '@playgiving/db';
import { originalOfSmall } from '../media/smallImages.ts';
import { file, noAi, startTestApp, type TestApp } from '../test-helpers.ts';
import type { AvatarRequest, GenerateAvatar } from './providers.ts';

const image = (format: 'jpeg' | 'png' | 'gif', color = '#ff8c42', size = 64) =>
  sharp({ create: { width: size, height: size, channels: 3, background: color } })
    [format]()
    .toBuffer();
const pngAvatar = async () => ({ bytes: await image('png'), mime: 'image/png' });

const apps: TestApp[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.stop()));
});

async function setup(generate: GenerateAvatar | null) {
  const t = await startTestApp({ generateAvatar: generate });
  apps.push(t);
  const cookie = t.hostCookie();
  const player = (await t.call(routes.createPlayer, { cookie, body: { name: 'Dee', username: 'dee', pin: '1234' } })).body;
  const photo = await image('jpeg', '#88aaff', 2400);
  const upload = () => t.call(routes.uploadPlayerPhoto, { cookie, params: { id: player.id }, body: file('dee.jpg', 'image/jpeg', photo) });
  const settled = () =>
    vi.waitFor(async () => {
      const current = (await t.call(routes.listPlayers, { cookie })).body.find((p: any) => p.id === player.id);
      if (current.avatarJob.status === 'generating') throw new Error('still generating');
      return current;
    });
  return { t, cookie, player, upload, settled };
}

describe('avatar generation', () => {
  it("reports on /api/health whether the caller's room can draw avatars", async () => {
    const { t, cookie } = await setup(pngAvatar);
    expect((await t.call(routes.health, { cookie })).body.ai).toEqual({ avatars: true, translations: false, voices: false, videos: false });
    expect((await t.call(routes.health)).body.ai.avatars).toBe(false);
    const none = await startTestApp();
    apps.push(none);
    expect((await none.call(routes.health, { cookie: none.hostCookie() })).body.ai.avatars).toBe(false);
  });

  it('returns at once, then ends with an avatar url and an idle job', async () => {
    const seen: AvatarRequest[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const gif = await image('gif');
    const { t, cookie, player, upload, settled } = await setup(async (request) => {
      if (request.reaction) return pngAvatar();
      seen.push(request);
      await gate;
      return { bytes: gif, mime: 'image/gif' };
    });
    await upload();

    const started = await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    expect(started.status).toBe(200);
    expect(started.body.avatarJob).toEqual({ status: 'generating' });
    expect(started.body.avatarUrl).toBeNull();

    const again = await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    expect(again.status).toBe(409);

    release();
    const done = await settled();
    expect(done.avatarJob).toEqual({ status: 'idle' });
    // Screens get the small version; the original is kept behind it.
    expect(done.avatarUrl).toMatch(/^\/uploads\/small\/v1\/avatar\/[0-9a-f-]+\.gif\.webp$/);
    const original = await t.app.inject({ method: 'GET', url: `/uploads/${originalOfSmall(done.avatarUrl)}` });
    expect(original.rawPayload.equals(gif)).toBe(true);

    expect(seen).toHaveLength(1);
    expect(seen[0]!.photo.mime).toBe('image/jpeg');
    expect(await sharp(seen[0]!.photo.bytes).metadata()).toMatchObject({ format: 'jpeg', width: 1024, height: 1024 });
    expect(seen[0]!.style).toMatch(/cartoon/i);
    expect(seen[0]!.reference).toBeNull();
  });

  it('makes the first avatar the style reference that later avatars receive', async () => {
    const seen: AvatarRequest[] = [];
    const { t, cookie, player, upload, settled } = await setup(async (request) => {
      if (request.reaction) return pngAvatar();
      seen.push(request);
      return { bytes: await image('gif', seen.length === 1 ? '#ff4d4d' : '#2fa8ff'), mime: 'image/gif' };
    });
    expect((await t.call(routes.getAvatarStyle, { cookie })).body).toEqual({ url: null });

    await upload();
    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    await settled();
    const style = (await t.call(routes.getAvatarStyle, { cookie })).body;
    expect(style.url).toMatch(/^\/uploads\/avatar\/[0-9a-f-]+\.png$/);
    const still = await t.app.inject({ method: 'GET', url: style.url });
    expect(await sharp(still.rawPayload).metadata()).toMatchObject({ format: 'png', width: 512, height: 512 });

    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    await settled();
    expect(seen[1]!.reference?.mime).toBe('image/png');
    expect((await t.call(routes.getAvatarStyle, { cookie })).body).toEqual(style);

    const picked = await t.call(routes.setAvatarStyle, { cookie, body: { playerId: player.id } });
    expect(picked.body.url).not.toBe(style.url);
    expect((await t.app.inject({ method: 'GET', url: style.url })).statusCode).toBe(404);

    const cleared = await t.call(routes.setAvatarStyle, { cookie, body: { playerId: null } });
    expect(cleared.body).toEqual({ url: null });
    const other = (await t.call(routes.createPlayer, { cookie, body: { name: 'No Face', username: 'noface', pin: '1234' } })).body;
    expect((await t.call(routes.setAvatarStyle, { cookie, body: { playerId: other.id } })).status).toBe(409);
  });

  it('sends the extra instructions for that one drawing only', async () => {
    const seen: AvatarRequest[] = [];
    const { t, cookie, player, upload, settled } = await setup(async (request) => {
      if (!request.reaction) seen.push(request);
      return pngAvatar();
    });
    await upload();
    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id }, body: { instructions: '  Her eyes are green ' } });
    await settled();
    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    await settled();
    expect(seen.map((request) => request.instructions)).toEqual(['Her eyes are green', undefined]);
    const tooLong = await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id }, body: { instructions: 'x'.repeat(301) } });
    expect(tooLong.status).toBe(400);
  });

  it('records the provider error when generation fails, and can retry', async () => {
    let calls = 0;
    const { t, cookie, player, upload, settled } = await setup(async () => {
      if (++calls === 1) throw new Error('OpenAI returned 400: moderation_blocked');
      return pngAvatar();
    });
    await upload();
    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    expect((await settled()).avatarJob).toEqual({ status: 'failed', error: 'OpenAI returned 400: moderation_blocked' });

    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    expect((await settled()).avatarJob).toEqual({ status: 'idle' });
  });

  it('needs a photo and a provider, and says how to fix each', async () => {
    const noPhoto = await setup(pngAvatar);
    const missingPhoto = await noPhoto.t.call(routes.generatePlayerAvatar, { cookie: noPhoto.cookie, params: { id: noPhoto.player.id } });
    expect(missingPhoto.status).toBe(409);
    expect(missingPhoto.body.error).toMatch(/photo/i);

    const noProvider = await setup(null);
    await noProvider.upload();
    const missingProvider = await noProvider.t.call(routes.generatePlayerAvatar, { cookie: noProvider.cookie, params: { id: noProvider.player.id } });
    expect(missingProvider.status).toBe(409);
    expect(missingProvider.body.error).toMatch(/OpenAI key in the admin portal/);
  });

  it('accepts a hand-uploaded avatar, GIFs included, without any provider', async () => {
    const { t, cookie, player } = await setup(null);
    const uploaded = await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('a.png', 'image/png', 'png') });
    expect(uploaded.body.avatarUrl).toMatch(/^\/uploads\/small\/v1\/avatar\//);
    expect(uploaded.body.avatarJob).toEqual({ status: 'idle' });
    const gif = await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('a.gif', 'image/gif', await image('gif')) });
    expect(gif.body.avatarUrl).toMatch(/\.gif\.webp$/);
  });

  it("lets a player make their own character but not touch anyone else's", async () => {
    const { t, cookie, player, settled } = await setup(pngAvatar);
    const other = (await t.call(routes.createPlayer, { cookie, body: { name: 'Bo', username: 'bo', pin: '1234' } })).body;
    const own = String((await t.call(routes.login, { body: { room: 'rc2026', username: 'dee', pin: '1234' } })).headers['set-cookie']).split(';')[0]!;
    const photo = () => file('me.jpg', 'image/jpeg', 'jpg');
    const mine = { cookie: own, params: { id: player.id } };
    const theirs = { cookie: own, params: { id: other.id } };

    expect((await t.call(routes.uploadPlayerPhoto, { ...mine, body: file('me.jpg', 'image/jpeg', await image('jpeg')) })).body.photoUrl).toMatch(
      /^\/uploads\/small\/v1\/photo\//,
    );
    expect((await t.call(routes.generatePlayerAvatar, mine)).status).toBe(200);
    expect((await settled()).avatarUrl).toMatch(/^\/uploads\/small\/v1\/avatar\//);

    expect((await t.call(routes.uploadPlayerPhoto, { ...theirs, body: photo() })).status).toBe(403);
    expect((await t.call(routes.uploadPlayerAvatar, { ...theirs, body: photo() })).status).toBe(403);
    expect((await t.call(routes.generatePlayerAvatar, theirs)).status).toBe(403);
    expect((await t.call(routes.setAvatarStyle, { cookie: own, body: { playerId: player.id } })).status).toBe(403);
  });

  it('draws a face for every reaction from the new avatar, and drops them when the avatar changes', async () => {
    const reactions: AvatarRequest[] = [];
    const { t, cookie, player, upload, settled } = await setup(async (request) => {
      if (request.reaction) reactions.push(request);
      return { bytes: await image('gif'), mime: 'image/gif' };
    });
    const faces = async () => (await t.call(routes.listPlayers, { cookie })).body.find((p: any) => p.id === player.id).reactionFaces;
    expect((await t.call(routes.generatePlayerReactions, { cookie, params: { id: player.id } })).status).toBe(409);

    await upload();
    await t.call(routes.generatePlayerAvatar, { cookie, params: { id: player.id } });
    await settled();
    await vi.waitFor(async () => expect(Object.keys(await faces()).sort()).toEqual([...REACTION_KEYS].sort()));
    expect(new Set(reactions.map((r) => r.reaction)).size).toBe(REACTION_KEYS.length);
    expect(reactions[0]).toMatchObject({ reference: null, photo: { mime: 'image/png' } });
    const drawn = await faces();
    expect((await t.app.inject({ method: 'GET', url: drawn.sad })).statusCode).toBe(200);

    // Nothing is missing, so asking again costs nothing.
    await t.call(routes.generatePlayerReactions, { cookie, params: { id: player.id } });
    await new Promise((r) => setTimeout(r, 50));
    expect(reactions).toHaveLength(REACTION_KEYS.length);

    await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('a.png', 'image/png', 'png') });
    expect(await faces()).toEqual({});
    expect(existsSync(path.join(t.config.dataDir, drawn.sad))).toBe(false);
  });

  it('deletes photo and avatar files with the player', async () => {
    const { t, cookie, player, upload } = await setup(null);
    const withPhoto = (await upload()).body;
    const avatar = (await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('a.png', 'image/png', 'png') })).body;
    const onDisk = (url: string) => existsSync(path.join(t.config.dataDir, 'uploads', originalOfSmall(url)!));
    expect([onDisk(withPhoto.photoUrl), onDisk(avatar.avatarUrl)]).toEqual([true, true]);
    await t.call(routes.deletePlayer, { cookie, params: { id: player.id } });
    expect([onDisk(withPhoto.photoUrl), onDisk(avatar.avatarUrl)]).toEqual([false, false]);
  });

  it('serves a small animated version of an avatar, made on first request, and draws heads from the original', async () => {
    const { t, cookie, player } = await setup(null);
    const uploaded = (
      await t.call(routes.uploadPlayerAvatar, { cookie, params: { id: player.id }, body: file('big.gif', 'image/gif', await image('gif', '#3cb371', 512)) })
    ).body;
    const small = await t.app.inject({ method: 'GET', url: uploaded.avatarUrl });
    expect(small.statusCode).toBe(200);
    expect(small.headers['content-type']).toBe('image/webp');
    expect(small.headers['cache-control']).toMatch(/immutable/);
    expect(await sharp(small.rawPayload).metadata()).toMatchObject({ format: 'webp', width: 256, height: 256 });
    // Asking for the head sheet by the small URL still draws from the original.
    const heads = await t.call(routes.headSheets, { cookie, body: { sources: [uploaded.avatarUrl] } });
    expect(heads.body[0]).not.toBeNull();
    // A small URL that names no player picture is just not found.
    expect((await t.app.inject({ method: 'GET', url: '/uploads/small/v1/avatar/../../playgiving.db.webp' })).statusCode).toBe(404);
  });

  it('fails jobs left generating by a previous run at boot', async () => {
    const { t, player } = await setup(null);
    t.db.update(players).set({ avatarJobStatus: 'generating' }).where(eq(players.id, player.id)).run();
    const restarted = await buildApp({ config: t.config, db: t.db, makeAi: noAi, webDist: null, logger: false });
    await restarted.close();
    const row = t.db.select().from(players).where(eq(players.id, player.id)).get();
    expect(row).toMatchObject({ avatarJobStatus: 'failed', avatarJobError: 'avatarInterrupted' });
  });
});
