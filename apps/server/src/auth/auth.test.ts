import { SHARED_MESSAGES } from '@playgiving/shared/i18n/all';
import { routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
beforeAll(async () => {
  t = await startTestApp();
});
afterAll(() => t.stop());

describe('auth', () => {
  it('logs the host in with a session cookie and returns them from /api/auth/me', async () => {
    const login = await t.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '1234' } });
    expect(login.status).toBe(200);
    expect(login.body.player).toMatchObject({ username: 'host', role: 'admin' });

    const setCookie = String(login.headers['set-cookie']);
    expect(setCookie).toMatch(/^pg_session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).not.toMatch(/Secure/i);

    const me = await t.call(routes.me, { cookie: setCookie.split(';')[0] });
    expect(me.status).toBe(200);
    expect(me.body.player.username).toBe('host');
  });

  it("tells a session its room's login name, and nobody else", async () => {
    const login = await t.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '1234' } });
    const cookie = String(login.headers['set-cookie']).split(';')[0];
    expect((await t.call(routes.getRoom, { cookie })).body).toEqual({ name: 'rc2026' });
    expect((await t.call(routes.getRoom, {})).status).toBe(401);
  });

  it('marks the cookie Secure only when SECURE_COOKIES is on', async () => {
    const secure = await startTestApp({ env: { SECURE_COOKIES: 'true' } });
    try {
      const login = await secure.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '1234' } });
      expect(String(login.headers['set-cookie'])).toMatch(/; Secure/i);
    } finally {
      await secure.stop();
    }
  });

  it('limits logins per guest behind a trusted proxy, and per proxy without one', async () => {
    // Every request reaches the server from the proxy (inject's 127.0.0.1); the proxy names the guest in X-Forwarded-For.
    const guest = (address: string) => ({ body: { room: 'rc2026', username: 'host', pin: '9999' }, headers: { 'x-forwarded-for': address } });
    for (const [env, otherGuest] of [
      [{ TRUST_PROXY: '127.0.0.1' }, 401],
      [{}, 429],
    ] as const) {
      const app = await startTestApp({ env });
      try {
        for (let i = 0; i < 10; i++) expect((await app.call(routes.login, guest('192.168.86.20'))).status).toBe(401);
        expect((await app.call(routes.login, guest('192.168.86.20'))).status).toBe(429);
        expect((await app.call(routes.login, guest('192.168.86.21'))).status).toBe(otherGuest);
      } finally {
        await app.stop();
      }
    }
  });

  it("offers the room's names at login only once the host turns it on, and never says whether a room exists", async () => {
    const app = await startTestApp();
    try {
      const host = app.hostCookie();
      await app.call(routes.createPlayer, { cookie: host, body: { name: 'Zed', username: 'zed', pin: '4321' } });
      await app.call(routes.createPlayer, { cookie: host, body: { name: 'Ann', username: 'ann', pin: '4321' } });
      const choices = async (room: string) => (await app.call(routes.loginChoices, { query: { room } })).body;

      expect(await choices('rc2026')).toEqual({ players: null, language: null });
      expect(await choices('no-such-room')).toEqual({ players: null, language: null });
      await app.call(routes.updateSettings, { cookie: host, body: { pickNameAtLogin: true } });
      expect(await choices('RC2026')).toEqual({
        players: [
          { username: 'ann', name: 'Ann' },
          { username: 'host', name: 'Host' },
          { username: 'zed', name: 'Zed' },
        ],
        language: 'en',
      });
      expect(await choices('no-such-room')).toEqual({ players: null, language: null });
      // A picked name logs in like a typed one.
      expect((await app.call(routes.login, { body: { room: 'rc2026', username: 'ann', pin: '4321' } })).status).toBe(200);
    } finally {
      await app.stop();
    }
  });

  it('lets a player change their own PIN, logs out their other phones, and the host can still reset it', async () => {
    const app = await startTestApp();
    try {
      const host = app.hostCookie();
      const pat = (await app.call(routes.createPlayer, { cookie: host, body: { name: 'Pat', username: 'pat', pin: '1111' } })).body;
      const login = async (pin: string) => {
        const res = await app.call(routes.login, { body: { room: 'rc2026', username: 'pat', pin } });
        return { status: res.status, cookie: String(res.headers['set-cookie'] ?? '').split(';')[0]! };
      };
      const [phone, tablet] = [await login('1111'), await login('1111')];
      const change = (cookie: string, currentPin: string, newPin: string) => app.call(routes.changePin, { cookie, body: { currentPin, newPin } });

      const wrong = await change(phone.cookie, '9999', '424242');
      expect(wrong.status).toBe(403);
      expect(wrong.body.error).toBe("That's not your current PIN.");
      expect((await change(phone.cookie, '1111', '424242')).status).toBe(200);

      expect((await app.call(routes.me, { cookie: phone.cookie })).status).toBe(200);
      expect((await app.call(routes.me, { cookie: tablet.cookie })).status).toBe(401);
      expect((await login('1111')).status).toBe(401);
      expect((await login('424242')).status).toBe(200);

      // Forgot it already: the host sets a new one.
      await app.call(routes.updatePlayer, { cookie: host, params: { id: pat.id }, body: { pin: '2222' } });
      expect((await login('424242')).status).toBe(401);
      expect((await login('2222')).status).toBe(200);
    } finally {
      await app.stop();
    }
  });

  it('never exposes the PIN hash in any response', async () => {
    const login = await t.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '1234' } });
    const list = await t.call(routes.listPlayers, { cookie: t.hostCookie() });
    for (const body of [login.body, list.body]) expect(JSON.stringify(body)).not.toMatch(/pinHash|pin_hash|scrypt/);
  });

  it('rejects a wrong PIN and an unknown user with the same message', async () => {
    const wrongPin = await t.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '9999' } });
    const unknown = await t.call(routes.login, { body: { room: 'rc2026', username: 'nobody', pin: '1234' } });
    expect(wrongPin.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPin.body).toEqual(unknown.body);
  });

  it('returns the first validation message for a malformed login', async () => {
    const response = await t.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: 'abc' } });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'PIN must be 4–6 digits', code: 'pinFormat' });
  });

  it('renders a refusal in the language the request names and keeps its code', async () => {
    const response = await t.call(routes.listPlayers, { headers: { 'x-language': 'es' } });
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: SHARED_MESSAGES.es.loginRequired, code: 'loginRequired' });
    expect(response.body.error).not.toBe(SHARED_MESSAGES.en.loginRequired);
    // Without the header, the browser's own preference decides, and English is the last resort.
    expect((await t.call(routes.listPlayers, { headers: { 'accept-language': 'ja-JP,ja;q=0.9' } })).body.error).toBe(SHARED_MESSAGES.ja.loginRequired);
    expect((await t.call(routes.listPlayers, { headers: { 'accept-language': 'sv' } })).body.error).toBe(SHARED_MESSAGES.en.loginRequired);
  });

  it('answers 401 when logged out and 403 when a player hits an admin route', async () => {
    const hostCookie = t.hostCookie();
    await t.call(routes.createPlayer, { cookie: hostCookie, body: { name: 'Pat', username: 'pat', pin: '4321' } });

    expect((await t.call(routes.listPlayers)).status).toBe(401);
    expect((await t.call(routes.createTeam, { body: { name: 'Reds', color: '#ff0000' } })).status).toBe(401);

    const patCookie = t.cookieFor('pat');
    expect((await t.call(routes.listPlayers, { cookie: patCookie })).status).toBe(200);
    const forbidden = await t.call(routes.createTeam, { cookie: patCookie, body: { name: 'Reds', color: '#ff0000' } });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body).toEqual({ error: 'Only the host can do that.', code: 'hostOnly' });
  });

  it('ends the session on logout', async () => {
    const cookie = t.hostCookie();
    expect((await t.call(routes.logout, { cookie })).status).toBe(200);
    expect((await t.call(routes.me, { cookie })).status).toBe(401);
  });

  it('protects the env admin from deletion and demotion', async () => {
    const cookie = t.hostCookie();
    const host = (await t.call(routes.me, { cookie })).body.player;
    expect((await t.call(routes.deletePlayer, { cookie, params: { id: host.id } })).status).toBe(409);
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: host.id }, body: { role: 'player' } })).status).toBe(409);
  });

  it("never lets a room's last host be demoted or deleted", async () => {
    const cookie = t.hostCookie();
    const host = (await t.call(routes.me, { cookie })).body.player;
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: host.id }, body: { role: 'player' } })).body.error).toMatch(/only host/);
    expect((await t.call(routes.deletePlayer, { cookie, params: { id: host.id } })).status).toBe(409);
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: host.id }, body: { pin: '5555' } })).status).toBe(200);

    const cohost = (await t.call(routes.createPlayer, { cookie, body: { name: 'Co', username: 'cohost', pin: '1234', role: 'admin' } })).body;
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: cohost.id }, body: { role: 'player' } })).body.role).toBe('player');
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: cohost.id }, body: { role: 'admin' } })).body.role).toBe('admin');
    expect((await t.call(routes.deletePlayer, { cookie, params: { id: cohost.id } })).status).toBe(200);
  });

  it('rate limits repeated login attempts', async () => {
    const limited = await startTestApp();
    try {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 12; attempt++) {
        statuses.push((await limited.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '0000' } })).status);
      }
      expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
      expect(statuses.slice(10)).toEqual([429, 429]);
      const blocked = await limited.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '0000' } });
      expect(blocked.body).toEqual({ error: expect.stringMatching(/too many/i), code: 'tooManyAttempts' });
    } finally {
      await limited.stop();
    }
  });
});
