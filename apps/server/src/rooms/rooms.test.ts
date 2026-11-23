import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { routes, type ClientToServerEvents, type ServerToClientEvents } from '@playgiving/shared';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPin } from '../auth/password.ts';
import { players } from '../db/schema.ts';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { ensureRoom } from './store.ts';

let t: TestApp;
/** The .env host's room ("rc2026") and a second party, "cousins", each with a host and a "gaby". */
let host: string;
let other: string;
let otherRoom: string;

async function addPlayer(roomId: string, username: string, role: 'admin' | 'player' = 'player') {
  t.db
    .insert(players)
    .values({ id: randomUUID(), roomId, name: username, username, pinHash: await hashPin('1234'), role })
    .run();
}

beforeAll(async () => {
  t = await startTestApp();
  host = t.hostCookie();
  otherRoom = ensureRoom(t.db, 'cousins');
  await addPlayer(otherRoom, 'boss', 'admin');
  await addPlayer(otherRoom, 'gaby');
  await t.call(routes.createPlayer, { cookie: host, body: { name: 'Gaby', username: 'gaby', pin: '4321' } });
  other = t.cookieFor('boss', otherRoom);
});
afterAll(() => t.stop());

const login = (room: string, username: string, pin: string) => t.call(routes.login, { body: { room, username, pin } });

describe('rooms', () => {
  it('logs a username into the room it is typed with', async () => {
    const mine = await login('rc2026', 'gaby', '4321');
    const theirs = await login('Cousins', 'gaby', '1234');
    expect(mine.status).toBe(200);
    expect(theirs.status).toBe(200);
    expect(mine.body.player.id).not.toBe(theirs.body.player.id);
  });

  it('rejects a wrong room like a wrong PIN', async () => {
    const wrongRoom = await login('cousins', 'host', '1234');
    const noRoom = await login('nowhere', 'gaby', '4321');
    const wrongPin = await login('rc2026', 'gaby', '1234');
    expect([wrongRoom.status, noRoom.status, wrongPin.status]).toEqual([401, 401, 401]);
    expect(wrongRoom.body).toEqual(wrongPin.body);
    expect(noRoom.body).toEqual(wrongPin.body);
  });

  it("lists only the room's own players, teams, games, and results", async () => {
    const team = (await t.call(routes.createTeam, { cookie: other, body: { name: 'Cousins team', color: '#ff0000' } })).body;
    const game = (await t.call(routes.createGame, { cookie: other, body: { name: 'Cousins game' } })).body;
    await t.call(routes.submitResults, { cookie: other, params: { id: game.id }, body: { ranks: [{ teamId: team.id, rank: 1 }] } });

    const names = async (cookie: string) => ({
      players: (await t.call(routes.listPlayers, { cookie })).body.map((p: { username: string }) => p.username).sort(),
      teams: (await t.call(routes.listTeams, { cookie })).body.map((x: { name: string }) => x.name),
      games: (await t.call(routes.listGames, { cookie })).body.map((x: { name: string }) => x.name),
      results: (await t.call(routes.listResults, { cookie })).body.length,
    });
    expect(await names(other)).toEqual({ players: ['boss', 'gaby'], teams: ['Cousins team'], games: ['Cousins game'], results: 1 });
    expect(await names(host)).toEqual({ players: ['gaby', 'host'], teams: [], games: [], results: 0 });

    // Clearing every score clears only this room's.
    await t.call(routes.clearAllResults, { cookie: host });
    expect((await t.call(routes.listResults, { cookie: other })).body).toHaveLength(1);
  });

  it("treats another room's player, team, or game as missing", async () => {
    const game = (await t.call(routes.createGame, { cookie: other, body: { name: 'Hidden' } })).body;
    const team = (await t.call(routes.createTeam, { cookie: other, body: { name: 'Hidden team', color: '#00ff00' } })).body;
    const boss = (await t.call(routes.listPlayers, { cookie: other })).body.find((p: { username: string }) => p.username === 'boss');

    expect((await t.call(routes.getGame, { cookie: host, params: { id: game.id } })).status).toBe(404);
    expect((await t.call(routes.deleteGame, { cookie: host, params: { id: game.id } })).status).toBe(404);
    expect((await t.call(routes.updateTeam, { cookie: host, params: { id: team.id }, body: { name: 'Mine now' } })).status).toBe(404);
    expect((await t.call(routes.updatePlayer, { cookie: host, params: { id: boss.id }, body: { name: 'Mine now' } })).status).toBe(404);
    expect((await t.call(routes.getGame, { cookie: other, params: { id: game.id } })).body.name).toBe('Hidden');
  });

  it("refuses another room's ids inside a request", async () => {
    const team = (await t.call(routes.createTeam, { cookie: other, body: { name: 'Far team', color: '#0000ff' } })).body;
    const boss = (await t.call(routes.listPlayers, { cookie: other })).body.find((p: { username: string }) => p.username === 'boss');
    const me = (await t.call(routes.me, { cookie: host })).body.player;
    const game = (await t.call(routes.createGame, { cookie: host, body: { name: 'Mine' } })).body;

    expect((await t.call(routes.assignTeams, { cookie: host, body: { assignments: [{ playerId: me.id, teamId: team.id }] } })).status).toBe(404);
    expect((await t.call(routes.assignTeams, { cookie: host, body: { assignments: [{ playerId: boss.id, teamId: null }] } })).status).toBe(404);
    expect((await t.call(routes.createPlayer, { cookie: host, body: { name: 'Lee', username: 'lee', pin: '1234', teamId: team.id } })).status).toBe(404);
    expect((await t.call(routes.updateGame, { cookie: host, params: { id: game.id }, body: { participants: [boss.id] } })).status).toBe(400);
    expect((await t.call(routes.submitResults, { cookie: host, params: { id: game.id }, body: { ranks: [{ teamId: team.id, rank: 1 }] } })).status).toBe(404);
    expect((await t.call(routes.setAvatarStyle, { cookie: host, body: { playerId: boss.id } })).status).toBe(404);
  });

  it('keeps settings and the theme per room, and shows the host room before login', async () => {
    await t.call(routes.updateSettings, { cookie: other, body: { eventTitle: 'Cousins Cup' } });
    expect((await t.call(routes.getSettings, { cookie: other })).body.eventTitle).toBe('Cousins Cup');
    expect((await t.call(routes.getSettings, { cookie: host })).body.eventTitle).not.toBe('Cousins Cup');
    expect((await t.call(routes.getTheme, { cookie: other })).body.title).toBe('Cousins Cup');
    expect((await t.call(routes.getTheme)).body.title).toBe((await t.call(routes.getTheme, { cookie: host })).body.title);
  });

  it('runs a live show per room, on its own sockets', async () => {
    await t.app.listen({ port: 0, host: '127.0.0.1' });
    const url = `http://127.0.0.1:${(t.app.server.address() as AddressInfo).port}`;
    const connect = (cookie: string) => {
      const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, { extraHeaders: { cookie }, transports: ['websocket'], reconnection: false });
      return new Promise<Socket<ServerToClientEvents, ClientToServerEvents>>((resolve) => socket.once('live:state', () => resolve(socket)));
    };
    const [mine, theirs] = await Promise.all([connect(host), connect(other)]);
    const heard: string[] = [];
    theirs.on('live:state', () => heard.push('live'));
    theirs.on('data:changed', ({ entity }) => heard.push(entity));
    const mineHeard = new Promise((resolve) => mine.once('live:state', resolve));
    try {
      const game = (await t.call(routes.createGame, { cookie: host, body: { name: 'Live here' } })).body;
      expect((await t.call(routes.liveCommand, { cookie: host, body: { type: 'overview', gameId: game.id } })).status).toBe(200);
      await mineHeard;
      // A game from another room cannot be put on this room's TV.
      expect((await t.call(routes.liveCommand, { cookie: other, body: { type: 'overview', gameId: game.id } })).status).toBe(409);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(heard).toEqual([]);
      expect((await t.call(routes.getLive, { cookie: other })).body.state).toEqual({ phase: 'lobby' });
    } finally {
      mine.close();
      theirs.close();
    }
  });
});
