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

  it('marks the cookie Secure only when SECURE_COOKIES is on', async () => {
    const secure = await startTestApp({ env: { SECURE_COOKIES: 'true' } });
    try {
      const login = await secure.call(routes.login, { body: { room: 'rc2026', username: 'host', pin: '1234' } });
      expect(String(login.headers['set-cookie'])).toMatch(/; Secure/i);
    } finally {
      await secure.stop();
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
    expect(response.body).toEqual({ error: 'PIN must be 4–6 digits' });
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
    expect(forbidden.body).toEqual({ error: expect.any(String) });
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
      expect(blocked.body).toEqual({ error: expect.stringMatching(/too many/i) });
    } finally {
      await limited.stop();
    }
  });
});
