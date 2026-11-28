import type { AddressInfo } from 'node:net';
import { INITIAL_VIDEO_CONTROL, routes, type ClientToServerEvents, type ServerToClientEvents } from '@playgiving/shared';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let url: string;
let cookie: string;
const open: Socket[] = [];

beforeAll(async () => {
  t = await startTestApp();
  await t.app.listen({ port: 0, host: '127.0.0.1' });
  url = `http://127.0.0.1:${(t.app.server.address() as AddressInfo).port}`;
  cookie = t.hostCookie();
});
afterEach(() => open.splice(0).forEach((s) => s.close()));
afterAll(() => t.stop());

function connect(headers?: Record<string, string>) {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, { extraHeaders: headers, transports: ['websocket'], reconnection: false });
  open.push(socket);
  return socket;
}

const once = <T>(socket: Socket, event: string) => new Promise<T>((resolve) => socket.once(event, resolve as never));

describe('realtime', () => {
  it('rejects a socket without a session', async () => {
    const socket = connect();
    const error = await new Promise<Error>((resolve) => socket.once('connect_error', resolve));
    expect(error.message).toMatch(/log in/i);
  });

  it('sends the live state on connect and answers time pings', async () => {
    const socket = connect({ cookie });
    const first = await once<{ state: unknown; serverNow: number }>(socket, 'live:state');
    expect(first.state).toEqual({ phase: 'lobby' });
    const serverNow = await socket.timeout(2000).emitWithAck('time:ping');
    expect(Math.abs(serverNow - Date.now())).toBeLessThan(2000);
  });

  it('broadcasts data changes and live commands', async () => {
    const socket = connect({ cookie });
    await once(socket, 'live:state');

    const changed = once<{ entity: string }>(socket, 'data:changed');
    await t.call(routes.createTeam, { cookie, body: { name: 'Live Team', color: '#2fa8ff' } });
    expect(await changed).toEqual({ entity: 'teams' });

    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Live Game' } })).body;
    const live = once<{ state: { phase: string } }>(socket, 'live:state');
    await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: game.id } });
    expect((await live).state).toEqual({ phase: 'overview', gameId: game.id, tiebreak: null, video: INITIAL_VIDEO_CONTROL });
  });

  it('broadcasts a player reaction to every screen and enforces the cooldown', async () => {
    const socket = connect({ cookie });
    await once(socket, 'live:state');
    const player = (await t.call(routes.createPlayer, { cookie, body: { name: 'Gaby', username: 'gaby', pin: '1234' } })).body;
    const playerCookie = String((await t.call(routes.login, { body: { room: 'rc2026', username: 'gaby', pin: '1234' } })).headers['set-cookie']).split(';')[0]!;

    const seen = once<Record<string, unknown>>(socket, 'reaction');
    expect((await t.call(routes.react, { cookie: playerCookie, body: { kind: 'sad', text: '  Get rekt  ' } })).status).toBe(200);
    expect(await seen).toMatchObject({ playerId: player.id, kind: 'sad', text: 'Get rekt' });

    const tooSoon = await t.call(routes.react, { cookie: playerCookie, body: { kind: 'cheer' } });
    expect(tooSoon.status).toBe(429);
    expect(tooSoon.body.error).toMatch(/again in [34]s/);

    await t.call(routes.updateSettings, { cookie, body: { reactionCooldownSec: 0 } });
    expect((await t.call(routes.react, { cookie: playerCookie, body: { kind: 'cheer' } })).status).toBe(200);
    expect((await t.call(routes.react, { cookie, body: { kind: 'cheer', text: 'x'.repeat(41) } })).status).toBe(400);
    expect((await t.call(routes.react, { body: { kind: 'cheer' } })).status).toBe(401);
  });

  it('tells every screen when the host has the remote open, and only the host counts', async () => {
    const tv = connect({ cookie });
    expect(await once<boolean>(tv, 'host:presence')).toBe(false);
    await t.call(routes.createPlayer, { cookie, body: { name: 'Bo', username: 'bo', pin: '1234' } });
    const playerCookie = String((await t.call(routes.login, { body: { room: 'rc2026', username: 'bo', pin: '1234' } })).headers['set-cookie']).split(';')[0]!;
    const phone = connect({ cookie: playerCookie });
    await once(phone, 'host:presence');

    // A player opening the remote page changes nothing.
    phone.emit('remote:presence', true);
    const quiet = await Promise.race([once<boolean>(tv, 'host:presence'), new Promise((resolve) => setTimeout(() => resolve('none'), 300))]);
    expect(quiet).toBe('none');

    const remote = connect({ cookie });
    await once(remote, 'host:presence');
    const arrived = once<boolean>(tv, 'host:presence');
    remote.emit('remote:presence', true);
    expect(await arrived).toBe(true);

    // Closing the remote, or losing its connection, means the host is gone again.
    const left = once<boolean>(tv, 'host:presence');
    remote.close();
    expect(await left).toBe(false);
  });
});
