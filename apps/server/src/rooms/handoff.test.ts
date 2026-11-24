import { randomUUID } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createLaunchToken, ensureRoom, games, hashPin, kv, players, rooms } from '@playgiving/db';
import { routes } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Uploads } from '../media/uploads.ts';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { purgeDeletedRooms } from './purge.ts';

let t: TestApp;
let uploads: Uploads;

beforeAll(async () => {
  t = await startTestApp();
  uploads = new Uploads(path.join(t.config.dataDir, 'uploads'));
});
afterAll(() => t.stop());

async function roomWithHost(name: string) {
  const roomId = ensureRoom(t.db, name);
  const playerId = randomUUID();
  t.db
    .insert(players)
    .values({ id: playerId, roomId, name: 'Boss', username: 'boss', pinHash: await hashPin('1234'), role: 'admin' })
    .run();
  return { roomId, playerId };
}

describe('launch passes from the admin service', () => {
  it('sign a browser in as the host, once', async () => {
    const { playerId } = await roomWithHost('launchy');
    const token = createLaunchToken(t.db, playerId);

    const first = await t.call(routes.launch, { body: { token } });
    expect(first.status).toBe(200);
    expect(first.body.player.id).toBe(playerId);
    const cookie = String(first.headers['set-cookie']).split(';')[0]!;
    expect((await t.call(routes.me, { cookie })).body.player.id).toBe(playerId);

    expect((await t.call(routes.launch, { body: { token } })).status).toBe(401);
  });

  it('expire after a minute', async () => {
    const { playerId } = await roomWithHost('stale');
    const token = createLaunchToken(t.db, playerId, Date.now() - 61_000);
    expect((await t.call(routes.launch, { body: { token } })).status).toBe(401);
  });
});

describe('a room the admin service deleted', () => {
  it('locks out at once, then loses its rows and files, and leaves other rooms alone', async () => {
    const { roomId, playerId } = await roomWithHost('doomed');
    const photo = 'photo/0b8f2a9e-1c3d-4e5f-8a7b-9c0d1e2f3a4b.jpg';
    const logo = 'theme/1b8f2a9e-1c3d-4e5f-8a7b-9c0d1e2f3a4b.png';
    const keptSong = 'music/youtube-dQw4w9WgXcQ.m4a';
    for (const file of [photo, logo, keptSong]) writeFileSync(path.join(uploads.dir, file), 'x');
    t.db.update(players).set({ photoPath: photo }).where(eq(players.id, playerId)).run();
    t.db
      .insert(kv)
      .values({ roomId, key: 'customTheme', value: { logoPath: logo } })
      .run();
    t.db
      .insert(games)
      .values({ id: randomUUID(), roomId, name: 'G', tagline: '', instructions: '', durationSec: 60, scene: 'race', sortOrder: 0, musicYoutubeId: 'dQw4w9WgXcQ' })
      .run();
    const token = createLaunchToken(t.db, playerId);

    t.db.update(rooms).set({ deletedAt: Date.now() }).where(eq(rooms.id, roomId)).run();
    expect((await t.call(routes.login, { body: { room: 'doomed', username: 'boss', pin: '1234' } })).status).toBe(401);
    expect((await t.call(routes.launch, { body: { token } })).status).toBe(401);

    expect(await purgeDeletedRooms(t.db, uploads)).toEqual([roomId]);
    expect(t.db.select().from(rooms).where(eq(rooms.id, roomId)).get()).toBeUndefined();
    expect(t.db.select().from(players).where(eq(players.roomId, roomId)).all()).toEqual([]);
    expect([photo, logo, keptSong].map((file) => existsSync(path.join(uploads.dir, file)))).toEqual([false, false, true]);
    expect((await t.call(routes.listPlayers, { cookie: t.hostCookie() })).status).toBe(200);
    // The name is free again.
    expect(ensureRoom(t.db, 'doomed')).not.toBe(roomId);
  });
});
