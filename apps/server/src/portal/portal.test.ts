import { accounts, consumeLaunchToken, games, kv, players, rooms, verifyPin } from '@playgiving/db';
import { adminRoutes, AI_MODEL_DEFAULTS, routes } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { realAi } from '../ai.ts';
import { buildApp } from '../app.ts';
import { parseConfig } from '../config.ts';
import { kvGet, kvSet } from '../db/kv.ts';
import { noAi, startTestApp, type TestApp } from '../test-helpers.ts';
import { resetPassword } from './accounts.ts';

const OPENAI = 'sk-test-0123456789abcdefWXYZ';
const GEMINI = 'AIza-test-0123456789abcd9876';
const sessionOf = (headers: Record<string, unknown>) =>
  [headers['set-cookie'] ?? []]
    .flat()
    .map((c) => String(c).split(';')[0]!)
    .find((c) => c.startsWith('pg_admin_session='));

describe('the first run', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startTestApp({ makeAi: realAi });
  });
  afterAll(() => t.stop());

  it('asks for setup until the first account exists, then never again', async () => {
    expect((await t.call(adminRoutes.me)).body).toEqual({ account: null, needsSetup: true, signUpOpen: false });
    expect((await t.call(routes.health)).body.needsSetup).toBe(true);

    const made = await t.call(adminRoutes.setup, { body: { name: 'Jo', username: 'Host', password: 'longenough', openai: OPENAI, gemini: null } });
    expect(made.status).toBe(200);
    expect(made.body.account).toMatchObject({ name: 'Jo', username: 'host' });
    const cookie = sessionOf(made.headers)!;
    expect((await t.call(adminRoutes.me, { cookie })).body).toMatchObject({ account: { username: 'host' }, needsSetup: false });
    expect((await t.call(routes.health)).body.needsSetup).toBe(false);

    const again = await t.call(adminRoutes.setup, { body: { name: 'Eve', username: 'eve', password: 'longenough', openai: null, gemini: null } });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('adminAlreadySetUp');
  });

  it('gives the first account every room without an owner, and its host player there', async () => {
    const owner = t.db.select().from(rooms).where(eq(rooms.id, t.roomId)).get()!.ownerAccountId;
    expect(owner).toEqual(expect.any(String));
    const host = t.db
      .select()
      .from(players)
      .where(and(eq(players.roomId, t.roomId), eq(players.username, 'host')))
      .get()!;
    expect(host.accountId).toBe(owner);
  });

  it('keeps sign-up closed without ALLOW_MULTIPLE_ADMINS', async () => {
    const tried = await t.call(adminRoutes.signUp, { body: { name: 'Eve', username: 'eve', password: 'longenough' } });
    expect(tried.status).toBe(403);
    expect(tried.body.code).toBe('adminSignUpClosed');
  });

  it('signs in with the right password only, and says the same thing for every miss', async () => {
    const wrong = await t.call(adminRoutes.signIn, { body: { username: 'host', password: 'nope-nope' } });
    const unknown = await t.call(adminRoutes.signIn, { body: { username: 'nobody', password: 'longenough' } });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body.error).toBe(unknown.body.error);
    const right = await t.call(adminRoutes.signIn, { body: { username: 'HOST', password: 'longenough' } });
    expect(right.status).toBe(200);
    expect(sessionOf(right.headers)).toBeTruthy();
  });

  it('turns on only the features its keys pay for, in the rooms it owns', async () => {
    const cookie = sessionOf((await t.call(adminRoutes.signIn, { body: { username: 'host', password: 'longenough' } })).headers)!;
    const ai = async () => (await t.call(routes.health, { cookie: t.hostCookie() })).body.ai;
    expect(await ai()).toEqual({ avatars: true, translations: true, voices: true, videos: false });
    expect((await t.call(routes.health)).body.ai).toEqual({ avatars: false, translations: false, voices: false, videos: false });

    await t.call(adminRoutes.setAiSettings, { cookie, body: { openai: null, gemini: GEMINI } });
    expect(await ai()).toEqual({ avatars: false, translations: false, voices: false, videos: true });
    const refused = await t.call(routes.generateTheme, { cookie: t.hostCookie(), body: { prompt: 'A rocket' } });
    expect(refused.status).toBe(409);
  });

  it('seals the keys, shows only their last characters, and keeps the models it picked', async () => {
    const cookie = sessionOf((await t.call(adminRoutes.signIn, { body: { username: 'host', password: 'longenough' } })).headers)!;
    const set = await t.call(adminRoutes.setAiSettings, { cookie, body: { openai: OPENAI, models: { image: 'gpt-image-next', video: null } } });
    expect(set.body).toEqual({
      openai: { set: true, last4: 'WXYZ' },
      gemini: { set: true, last4: '9876' },
      models: { ...AI_MODEL_DEFAULTS, image: 'gpt-image-next' },
    });
    const row = t.db.select().from(accounts).get()!;
    expect(row.openaiApiKey).toMatch(/^enc:v1:/);
    expect(JSON.stringify(row)).not.toContain(OPENAI);
    expect(JSON.stringify(row)).not.toContain(GEMINI);

    const reset = await t.call(adminRoutes.setAiSettings, { cookie, body: { models: { image: null } } });
    expect(reset.body.models).toEqual(AI_MODEL_DEFAULTS);
    expect((await t.call(adminRoutes.setAiSettings, { cookie, body: { openai: 'has spaces in it, oops' } })).status).toBe(400);
  });

  it('resets a forgotten password and signs the account out everywhere (just set-password)', async () => {
    const cookie = sessionOf((await t.call(adminRoutes.signIn, { body: { username: 'host', password: 'longenough' } })).headers)!;
    await resetPassword(t.db, 'host', 'brand-new-pass');
    expect((await t.call(adminRoutes.getAiSettings, { cookie })).status).toBe(401);
    expect((await t.call(adminRoutes.signIn, { body: { username: 'host', password: 'brand-new-pass' } })).status).toBe(200);
    await expect(resetPassword(t.db, 'nobody', 'brand-new-pass')).rejects.toThrow(/No admin account/);
  });
});

describe('rooms, with ALLOW_MULTIPLE_ADMINS', () => {
  let t: TestApp;
  let mine: string;
  let theirs: string;
  beforeAll(async () => {
    t = await startTestApp({ env: { ALLOW_MULTIPLE_ADMINS: 'true' } });
    mine = sessionOf(
      (await t.call(adminRoutes.setup, { body: { name: 'Boss', username: 'boss', password: 'longenough', openai: null, gemini: null } })).headers,
    )!;
    expect((await t.call(adminRoutes.me)).body.signUpOpen).toBe(true);
    theirs = sessionOf((await t.call(adminRoutes.signUp, { body: { name: 'Other', username: 'other', password: 'longenough' } })).headers)!;
  });
  afterAll(() => t.stop());

  const newRoom = (cookie: string, name: string) => t.call(adminRoutes.createRoom, { cookie, body: { name, hostPin: '2468' } });

  it("shows a signed-in admin the server's .env settings, never the secret key", async () => {
    expect((await t.call(adminRoutes.serverSettings)).status).toBe(401);
    expect((await t.call(adminRoutes.serverSettings, { cookie: mine })).body).toEqual({
      customDomain: null,
      trustProxy: [],
      allowMultipleAdmins: true,
      secureCookies: false,
      secretKey: 'file',
    });
  });

  it('needs a signed-in account, and a username nobody has', async () => {
    expect((await t.call(adminRoutes.listRooms)).status).toBe(401);
    expect((await t.call(adminRoutes.signUp, { body: { name: 'Copy', username: 'boss', password: 'longenough' } })).body.code).toBe('adminUsernameTaken');
  });

  it('makes a room with its host, and lists only the account’s own', async () => {
    const made = await newRoom(mine, 'Smith-Feast');
    expect(made.status).toBe(200);
    expect(made.body).toMatchObject({ name: 'smith-feast', host: { name: 'Boss', username: 'boss' }, counts: { players: 1, teams: 0, games: 0 } });
    await newRoom(theirs, 'their-party');
    expect((await t.call(adminRoutes.listRooms, { cookie: theirs })).body.map((r: { name: string }) => r.name)).toEqual(['their-party']);
  });

  it('checks names: taken, reserved, and badly formed', async () => {
    const check = async (name: string) => (await t.call(adminRoutes.checkRoomName, { cookie: mine, body: { name } })).body;
    expect(await check('smith-feast')).toMatchObject({ available: false });
    expect(await check('Their-Party')).toMatchObject({ available: false });
    expect((await check('admin')).reason).toMatch(/reserved/);
    expect((await check('a b')).available).toBe(false);
    expect(await check('fresh-name')).toEqual({ available: true, reason: null });
    expect((await newRoom(mine, 'their-party')).status).toBe(409);
  });

  it("treats another account's room as missing", async () => {
    const id = (await t.call(adminRoutes.listRooms, { cookie: theirs })).body[0].id;
    expect((await t.call(adminRoutes.getRoom, { cookie: mine, params: { id } })).status).toBe(404);
    expect((await t.call(adminRoutes.renameRoom, { cookie: mine, params: { id }, body: { name: 'stolen' } })).status).toBe(404);
    expect((await t.call(adminRoutes.launchRoom, { cookie: mine, params: { id }, body: { to: 'tv' } })).status).toBe(404);
    expect((await t.call(adminRoutes.deleteRoom, { cookie: mine, params: { id } })).status).toBe(404);
    expect((await t.call(adminRoutes.getRoom, { cookie: theirs, params: { id } })).status).toBe(200);
  });

  it('renames, changes the host PIN, and opens the room as its host', async () => {
    const id = (await newRoom(mine, 'renamer')).body.id;
    expect((await t.call(adminRoutes.renameRoom, { cookie: mine, params: { id }, body: { name: 'Renamed' } })).body.name).toBe('renamed');

    expect((await t.call(adminRoutes.setHostPin, { cookie: mine, params: { id }, body: { pin: '975310' } })).status).toBe(200);
    const host = t.db.select().from(players).where(eq(players.roomId, id)).get()!;
    expect(await verifyPin('975310', host.pinHash)).toBe(true);

    const { url } = (await t.call(adminRoutes.launchRoom, { cookie: mine, params: { id }, body: { to: 'tv' } })).body;
    expect(url).toMatch(/^\/launch\?to=tv#/);
    const launched = await t.call(routes.launch, { body: { token: url.split('#')[1] } });
    expect(launched.body.player).toMatchObject({ username: 'boss', role: 'admin' });
    expect(consumeLaunchToken(t.db, url.split('#')[1])).toBeNull();
  });

  it('makes a demo room: three teams of four, ten library games, lineups dealt evenly, and PIN 1234 for everyone', async () => {
    const made = await t.call(adminRoutes.createDemoRoom, { cookie: mine });
    expect(made.status).toBe(200);
    expect(made.body).toMatchObject({ name: 'demo', host: { username: 'boss' }, counts: { players: 12, teams: 3, games: 10 } });
    const roomId: string = made.body.id;
    expect(kvGet(t.db, roomId, 'settings')).toMatchObject({ eventTitle: 'Demo' });

    const people = t.db.select().from(players).where(eq(players.roomId, roomId)).all();
    for (const person of people) expect(await verifyPin('1234', person.pinHash)).toBe(true);
    const sizes = new Map<string | null, number>();
    for (const person of people) sizes.set(person.teamId, (sizes.get(person.teamId) ?? 0) + 1);
    expect([...sizes.values()]).toEqual([4, 4, 4]);

    // A game without a lineup is everyone's; the rest are dealt so nobody plays two games more than anyone else.
    const turns = new Map(people.map((person) => [person.id, 0]));
    for (const game of t.db.select().from(games).where(eq(games.roomId, roomId)).all()) {
      for (const id of game.participants ?? people.map((person) => person.id)) turns.set(id, (turns.get(id) ?? 0) + 1);
    }
    expect(Math.max(...turns.values()) - Math.min(...turns.values())).toBeLessThanOrEqual(1);

    expect((await t.call(adminRoutes.createDemoRoom, { cookie: mine })).body.name).toBe('demo-2');
    expect((await t.call(adminRoutes.createDemoRoom)).status).toBe(401);
  });

  it('deletes by marking the room, and hides it at once', async () => {
    const id = (await newRoom(mine, 'goner')).body.id;
    expect((await t.call(adminRoutes.deleteRoom, { cookie: mine, params: { id } })).status).toBe(200);
    expect(t.db.select().from(rooms).where(eq(rooms.id, id)).get()?.deletedAt).toEqual(expect.any(Number));
    expect((await t.call(adminRoutes.listRooms, { cookie: mine })).body.map((r: { name: string }) => r.name)).not.toContain('goner');
    expect((await t.call(adminRoutes.getRoom, { cookie: mine, params: { id } })).status).toBe(404);
  });
});

describe('the party Wi-Fi', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await startTestApp();
  });
  afterAll(() => t.stop());

  it('is sealed in the database, and read back whole', async () => {
    const cookie = t.hostCookie();
    const saved = await t.call(routes.updateSettings, { cookie, body: { wifiName: 'Turkey Net', wifiPassword: 'gravy-boat-42' } });
    expect(saved.body).toMatchObject({ wifiName: 'Turkey Net', wifiPassword: 'gravy-boat-42' });
    await t.call(routes.updateSettings, { cookie, body: { prizeText: 'A pie' } });
    expect((await t.call(routes.getSettings, { cookie })).body).toMatchObject({ wifiName: 'Turkey Net', wifiPassword: 'gravy-boat-42', prizeText: 'A pie' });

    const stored = JSON.stringify(t.db.select().from(kv).where(eq(kv.roomId, t.roomId)).all());
    expect(stored).not.toContain('Turkey Net');
    expect(stored).not.toContain('gravy-boat-42');
    expect(kvGet(t.db, t.roomId, 'wifi')).toEqual({ sealed: expect.stringMatching(/^enc:v1:/) });
  });

  it('moves to SECRET_KEY when one is set, and the key file goes', async () => {
    const own = await startTestApp();
    const t = own;
    const cookie = t.hostCookie();
    await t.call(routes.updateSettings, { cookie, body: { wifiName: 'Moving Net', wifiPassword: 'moving-pass' } });
    const keyFile = path.join(t.config.dataDir, 'secret.key');
    expect(existsSync(keyFile)).toBe(true);

    const config = parseConfig({ DATA_DIR: t.config.dataDir, SECRET_KEY: 'a-long-enough-secret-for-tests' });
    const restarted = await buildApp({ config, db: t.db, makeAi: noAi, webDist: null, logger: false });
    expect(existsSync(keyFile)).toBe(false);
    const read = await restarted.inject({ method: 'GET', url: '/api/settings', headers: { cookie } });
    expect(JSON.parse(read.body)).toMatchObject({ wifiName: 'Moving Net', wifiPassword: 'moving-pass' });
    await restarted.close();
    await own.stop();
  });

  it('saved in the clear before, is sealed on the next start', async () => {
    kvSet(t.db, t.roomId, 'settings', { eventTitle: 'Old Party', wifiName: 'Old Net', wifiPassword: 'old-secret' });
    t.db
      .delete(kv)
      .where(and(eq(kv.roomId, t.roomId), eq(kv.key, 'wifi')))
      .run();
    const restarted = await buildApp({ config: t.config, db: t.db, makeAi: noAi, webDist: null, logger: false });
    await restarted.close();

    expect(kvGet(t.db, t.roomId, 'settings')).toEqual({ eventTitle: 'Old Party' });
    expect((await t.call(routes.getSettings, { cookie: t.hostCookie() })).body).toMatchObject({
      eventTitle: 'Old Party',
      wifiName: 'Old Net',
      wifiPassword: 'old-secret',
    });
  });
});
