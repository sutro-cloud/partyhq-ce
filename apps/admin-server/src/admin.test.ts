import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { consumeLaunchToken, openDb, players, rooms, verifyPin, type Db } from '@playgiving/db';
import { adminRoutes, buildPath, type PathParams, type RouteDef } from '@playgiving/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetPassword } from './accounts.ts';
import { buildAdminApp } from './app.ts';
import { parseAdminConfig } from './config.ts';
import { TOKEN_URL } from './google.ts';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';

let dir: string;
let db: Db;
let close: () => void;
let app: FastifyInstance;
/** What the fake Google puts in the next ID token, on top of a valid one. */
let nextClaims: Record<string, unknown> = {};

const unsignedJwt = (claims: object) => ['{"alg":"RS256"}', JSON.stringify(claims), 'sig'].map((part) => Buffer.from(part).toString('base64url')).join('.');

/** Google's token endpoint: checks the PKCE verifier against the challenge the app sent, then returns an ID token. */
const challenges = new Map<string, string>();
const fakeGoogle: typeof fetch = async (url, init) => {
  if (String(url) !== TOKEN_URL) throw new Error(`Unexpected fetch to ${String(url)}`);
  const form = new URLSearchParams(String(init?.body));
  const { createHash } = await import('node:crypto');
  const challenge = createHash('sha256')
    .update(form.get('code_verifier') ?? '')
    .digest('base64url');
  const nonce = challenges.get(challenge);
  if (!nonce || form.get('client_secret') !== 'shh') return new Response('{"error":"invalid_grant"}', { status: 400 });
  const claims = { iss: 'https://accounts.google.com', aud: CLIENT_ID, exp: Date.now() / 1000 + 600, nonce, sub: 'g-1', email: 'Me@Example.com', email_verified: true, name: 'Me' };
  return Response.json({ id_token: unsignedJwt({ ...claims, ...nextClaims }) });
};

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'playgiving-admin-'));
  ({ db, close } = await openDb(dir));
  const config = parseAdminConfig(
    { DATA_DIR: dir, GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: 'shh', ADMIN_ALLOWED_EMAILS: 'me@example.com, @friends.org', PLAY_URL: 'https://play.test' },
    true,
  );
  app = await buildAdminApp({ config, db, fetch: fakeGoogle, webDist: null, logger: false });
});
afterAll(async () => {
  await app.close();
  close();
  rmSync(dir, { recursive: true, force: true });
});

const cookieOf = (setCookie: string | string[] | undefined, name: string) =>
  [setCookie ?? []]
    .flat()
    .map((c) => c.split(';')[0]!)
    .find((c) => c.startsWith(`${name}=`));

/** Runs the whole Google round trip the way a browser would, returning where it landed and the session cookie. */
async function signIn(claims: Record<string, unknown> = {}, tamper: { state?: string } = {}) {
  nextClaims = claims;
  const start = await app.inject({ method: 'GET', url: '/api/auth/google' });
  const google = new URL(start.headers.location as string);
  challenges.set(google.searchParams.get('code_challenge')!, google.searchParams.get('nonce')!);
  const pending = cookieOf(start.headers['set-cookie'], 'pg_admin_signin')!;
  const state = tamper.state ?? google.searchParams.get('state');
  const back = await app.inject({ method: 'GET', url: `/api/auth/google/callback?code=abc&state=${state}`, headers: { cookie: pending } });
  return { start, google, landed: back.headers.location, session: cookieOf(back.headers['set-cookie'], 'pg_admin_session') };
}

async function call<R extends RouteDef>(route: R, { cookie, params, body }: { cookie?: string; params?: Record<string, string>; body?: unknown } = {}) {
  const response = await app.inject({
    method: route.method,
    url: buildPath(route.path, (params ?? {}) as PathParams<R['path']>),
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    payload: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.statusCode, body: response.body ? (JSON.parse(response.body) as any) : undefined };
}

describe('Google sign-in', () => {
  it('sends the browser to Google with PKCE and a nonce, and signs it in on the way back', async () => {
    const { start, google, landed, session } = await signIn();
    expect(start.statusCode).toBe(302);
    expect(google.origin + google.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(google.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(google.searchParams.get('redirect_uri')).toBe('http://localhost:3100/api/auth/google/callback');
    expect(google.searchParams.get('code_challenge_method')).toBe('S256');
    expect(landed).toBe('/');
    const me = await call(adminRoutes.me, { cookie: session });
    expect(me.body.account).toMatchObject({ email: 'me@example.com', name: 'Me' });
    expect(me.body.playUrl).toBe('https://play.test');
  });

  it('refuses a callback whose state does not match', async () => {
    const { landed, session } = await signIn({}, { state: 'forged' });
    expect(landed).toBe('/?signin=failed');
    expect(session).toBeUndefined();
  });

  it('refuses ID tokens for another app or another sign-in', async () => {
    expect((await signIn({ aud: 'someone-else' })).landed).toBe('/?signin=failed');
    expect((await signIn({ nonce: 'replayed' })).landed).toBe('/?signin=failed');
    expect((await signIn({ exp: Date.now() / 1000 - 10 })).landed).toBe('/?signin=failed');
  });

  it('lets in only the listed emails and domains, and only verified ones', async () => {
    expect((await signIn({ sub: 'g-2', email: 'stranger@example.com' })).landed).toBe('/?signin=not-allowed');
    expect((await signIn({ sub: 'g-3', email: 'me@example.com', email_verified: false })).landed).toBe('/?signin=not-allowed');
    expect((await signIn({ sub: 'g-4', email: 'pal@friends.org' })).landed).toBe('/');
  });

  it('lets anyone in when ADMIN_ALLOWED_EMAILS is empty', async () => {
    const open = await buildAdminApp({ config: parseAdminConfig({ DATA_DIR: dir }, true), db, webDist: null, logger: false });
    const made = await open.inject({ method: 'POST', url: adminRoutes.signUp.path, headers: { 'content-type': 'application/json' }, payload: JSON.stringify({ email: 'anyone@anywhere.net', password: 'long-enough' }) });
    expect(made.statusCode).toBe(200);
    await open.close();
  });

  it('says when Google is not set up', async () => {
    const bare = await buildAdminApp({ config: parseAdminConfig({ DATA_DIR: dir }, true), db, webDist: null, logger: false });
    expect((await bare.inject({ method: 'GET', url: '/api/auth/google' })).headers.location).toBe('/?signin=unconfigured');
    expect(JSON.parse((await bare.inject({ method: 'GET', url: '/api/me' })).body)).toMatchObject({ account: null, googleReady: false });
    await bare.close();
  });
});

describe('rooms', () => {
  let mine: string;
  let theirs: string;
  beforeAll(async () => {
    mine = (await signIn()).session!;
    theirs = (await signIn({ sub: 'g-5', email: 'other@friends.org' })).session!;
    await call(adminRoutes.setHostProfile, { cookie: mine, body: { name: 'Boss', username: 'boss' } });
    await call(adminRoutes.setHostProfile, { cookie: theirs, body: { name: 'Other', username: 'other' } });
  });

  const newRoom = (cookie: string, name: string) => call(adminRoutes.createRoom, { cookie, body: { name, hostPin: '2468' } });

  it('needs a signed-in account', async () => {
    expect((await call(adminRoutes.listRooms)).status).toBe(401);
  });

  it('makes a room with its host, and lists only the account’s own', async () => {
    const made = await newRoom(mine, 'Smith-Feast');
    expect(made.status).toBe(200);
    expect(made.body).toMatchObject({ name: 'smith-feast', host: { name: 'Boss', username: 'boss' }, counts: { players: 1, teams: 0, games: 0 } });
    await newRoom(theirs, 'their-party');
    expect((await call(adminRoutes.listRooms, { cookie: mine })).body.map((r: { name: string }) => r.name)).toEqual(['smith-feast']);
  });

  it('checks names: taken, reserved, and badly formed', async () => {
    const check = async (name: string) => (await call(adminRoutes.checkRoomName, { cookie: mine, body: { name } })).body;
    expect(await check('smith-feast')).toMatchObject({ available: false });
    expect(await check('Their-Party')).toMatchObject({ available: false });
    expect((await check('admin')).reason).toMatch(/reserved/);
    expect((await check('a b')).available).toBe(false);
    expect(await check('fresh-name')).toEqual({ available: true, reason: null });
    expect((await newRoom(mine, 'their-party')).status).toBe(409);
  });

  it("treats another account's room as missing", async () => {
    const id = (await call(adminRoutes.listRooms, { cookie: theirs })).body[0].id;
    expect((await call(adminRoutes.getRoom, { cookie: mine, params: { id } })).status).toBe(404);
    expect((await call(adminRoutes.renameRoom, { cookie: mine, params: { id }, body: { name: 'stolen' } })).status).toBe(404);
    expect((await call(adminRoutes.launchRoom, { cookie: mine, params: { id }, body: { to: 'tv' } })).status).toBe(404);
    expect((await call(adminRoutes.deleteRoom, { cookie: mine, params: { id } })).status).toBe(404);
    expect((await call(adminRoutes.getRoom, { cookie: theirs, params: { id } })).status).toBe(200);
  });

  it('renames, changes the host PIN, and opens the room as its host', async () => {
    const id = (await newRoom(mine, 'renamer')).body.id;
    expect((await call(adminRoutes.renameRoom, { cookie: mine, params: { id }, body: { name: 'Renamed' } })).body.name).toBe('renamed');

    expect((await call(adminRoutes.setHostPin, { cookie: mine, params: { id }, body: { pin: '975310' } })).status).toBe(200);
    const host = db.select().from(players).where(eq(players.roomId, id)).get()!;
    expect(await verifyPin('975310', host.pinHash)).toBe(true);

    const { url } = (await call(adminRoutes.launchRoom, { cookie: mine, params: { id }, body: { to: 'tv' } })).body;
    expect(url).toMatch(/^https:\/\/play\.test\/launch\?to=tv#/);
    expect(consumeLaunchToken(db, url.split('#')[1])).toBe(host.id);
  });

  it('deletes by marking the room for the game server, and hides it at once', async () => {
    const id = (await newRoom(mine, 'goner')).body.id;
    expect((await call(adminRoutes.deleteRoom, { cookie: mine, params: { id } })).status).toBe(200);
    expect(db.select().from(rooms).where(eq(rooms.id, id)).get()?.deletedAt).toEqual(expect.any(Number));
    expect((await call(adminRoutes.listRooms, { cookie: mine })).body.map((r: { name: string }) => r.name)).not.toContain('goner');
    expect((await call(adminRoutes.getRoom, { cookie: mine, params: { id } })).status).toBe(404);
  });
});

describe('host profile', () => {
  let session: string;
  beforeAll(async () => {
    session = (await signIn({ sub: 'g-6', email: 'new@friends.org', name: 'Google Name' })).session!;
  });
  const setProfile = (body: object) => call(adminRoutes.setHostProfile, { cookie: session, body });

  it('starts with no username, and no room can be made until there is one', async () => {
    expect((await call(adminRoutes.me, { cookie: session })).body.account).toMatchObject({ name: 'Google Name', username: null });
    const room = await call(adminRoutes.createRoom, { cookie: session, body: { name: 'too-soon', hostPin: '1234' } });
    expect(room.body.error).toMatch(/display name and username first/);
  });

  it('needs a display name and a well formed username no other account has', async () => {
    expect((await setProfile({ name: ' ', username: 'fine' })).status).toBe(400);
    expect((await setProfile({ name: 'New', username: 'a b' })).status).toBe(400);
    const taken = await setProfile({ name: 'New', username: 'BOSS' });
    expect([taken.status, taken.body.error]).toEqual([409, 'That username is taken. Try another.']);
  });

  it('is set once, and is the host in every room', async () => {
    expect((await setProfile({ name: 'New', username: ' NewHost ' })).body.account).toMatchObject({ name: 'New', username: 'newhost' });
    expect((await setProfile({ name: 'Again', username: 'another' })).status).toBe(409);
    for (const name of ['first-do', 'second-do']) {
      const room = await call(adminRoutes.createRoom, { cookie: session, body: { name, hostPin: '1234' } });
      expect(room.body.host).toEqual({ name: 'New', username: 'newhost' });
    }
  });

  it('keeps the display name when Google sends its own on a later sign-in', async () => {
    const again = (await signIn({ sub: 'g-6', email: 'new@friends.org', name: 'Google Name' })).session;
    expect((await call(adminRoutes.me, { cookie: again })).body.account.name).toBe('New');
  });
});

describe('email and password accounts', () => {
  const signUp = (email: string, password = 'turkey-time') => call(adminRoutes.signUp, { body: { email, password } });
  const signIn = (email: string, password: string) => call(adminRoutes.signIn, { body: { email, password } });
  const sessionOf = async (body: object, route: typeof adminRoutes.signUp | typeof adminRoutes.signIn) => {
    const response = await app.inject({ method: 'POST', url: route.path, headers: { 'content-type': 'application/json' }, payload: JSON.stringify(body) });
    return cookieOf(response.headers['set-cookie'], 'pg_admin_session');
  };

  it('are on by default, and say so', async () => {
    expect((await call(adminRoutes.me)).body.passwordAuth).toBe(true);
  });

  it('sign up with an allowed email and are signed in at once', async () => {
    const session = await sessionOf({ email: ' Pat@Friends.org ', password: 'turkey-time' }, adminRoutes.signUp);
    const me = await call(adminRoutes.me, { cookie: session });
    expect(me.body.account).toMatchObject({ email: 'pat@friends.org', name: null, username: null, pictureUrl: null });
    await call(adminRoutes.setHostProfile, { cookie: session, body: { name: 'Pat', username: 'pat' } });
    const room = await call(adminRoutes.createRoom, { cookie: session, body: { name: 'pats-party', hostPin: '1234' } });
    expect(room.body.host).toEqual({ name: 'Pat', username: 'pat' });
  });

  it('need an email and 8 or more characters of password', async () => {
    expect((await signUp('not-an-email')).body.error).toMatch(/email address/);
    expect((await signUp('short@friends.org', 'seven77')).body.error).toMatch(/8 characters/);
  });

  it('refuse emails off the guest list, and a second account for one email', async () => {
    expect((await signUp('stranger@example.com')).status).toBe(403);
    expect((await signUp('pat@friends.org')).body.error).toMatch(/already an account with that email/);
  });

  it('sign in with the right password only, and say the same thing for every miss', async () => {
    expect((await signIn('PAT@friends.org', 'turkey-time')).body.account.email).toBe('pat@friends.org');
    const wrong = await signIn('pat@friends.org', 'wrong-password');
    const unknown = await signIn('nobody@friends.org', 'turkey-time');
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('stay apart from a Google account with the same email', async () => {
    const google = (await signIn('me@example.com', 'anything')).status;
    expect(google).toBe(401);
    const made = await signUp('me@example.com', 'my-own-password');
    expect(made.status).toBe(200);
    expect(made.body.account.id).not.toBe((await call(adminRoutes.me, { cookie: (await signInGoogle()).session })).body.account.id);
  });

  it('turn off with ADMIN_PASSWORD_AUTH=false, signing existing password sessions out too', async () => {
    const session = await sessionOf({ email: 'pat@friends.org', password: 'turkey-time' }, adminRoutes.signIn);
    const config = parseAdminConfig({ DATA_DIR: dir, ADMIN_PASSWORD_AUTH: 'false', ADMIN_ALLOWED_EMAILS: '*' }, true);
    const off = await buildAdminApp({ config, db, webDist: null, logger: false });
    const inject = async (url: string, body?: object, cookie?: string) => {
      const response = await off.inject({
        method: body ? 'POST' : 'GET',
        url,
        headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
        payload: body && JSON.stringify(body),
      });
      return { status: response.statusCode, body: JSON.parse(response.body) };
    };
    expect((await inject('/api/me')).body.passwordAuth).toBe(false);
    expect((await inject('/api/auth/signup', { email: 'new@x.org', password: 'long-enough' })).status).toBe(403);
    expect((await inject('/api/auth/signin', { email: 'pat@friends.org', password: 'turkey-time' })).status).toBe(403);
    expect((await inject('/api/me', undefined, session)).body.account).toBeNull();
    expect((await inject('/api/rooms', undefined, session)).status).toBe(401);
    await off.close();
  });
});

describe('just set-password', () => {
  it('replaces the password and signs the account out everywhere', async () => {
    const body = { email: 'reset@friends.org', password: 'forgot-this-one' };
    const made = await app.inject({
      method: 'POST',
      url: adminRoutes.signUp.path,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify(body),
    });
    const session = cookieOf(made.headers['set-cookie'], 'pg_admin_session');

    await resetPassword(db, 'reset@friends.org', 'brand-new-password');
    expect((await call(adminRoutes.me, { cookie: session })).body.account).toBeNull();
    expect((await call(adminRoutes.signIn, { body })).status).toBe(401);
    expect((await call(adminRoutes.signIn, { body: { email: body.email, password: 'brand-new-password' } })).status).toBe(200);
  });

  it('refuses Google accounts and unknown emails', async () => {
    await expect(resetPassword(db, 'other@friends.org', 'whatever-123')).rejects.toThrow(/signs in with Google/);
    await expect(resetPassword(db, 'ghost@friends.org', 'whatever-123')).rejects.toThrow(/No account/);
  });
});

const signInGoogle = () => signIn();
