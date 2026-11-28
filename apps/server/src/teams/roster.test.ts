import { routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

const newTeam = async (name: string, color = '#2fa8ff') => (await t.call(routes.createTeam, { cookie, body: { name, color } })).body;
const newPlayer = async (username: string, extra: Record<string, unknown> = {}) =>
  (await t.call(routes.createPlayer, { cookie, body: { name: username.toUpperCase(), username, pin: '1111', ...extra } })).body;

describe('teams and players', () => {
  it('creates teams in order, assigns players, and reads it all back', async () => {
    const reds = await newTeam('Reds', '#ff4d4d');
    const blues = await newTeam('Blues');
    expect(blues.sortOrder).toBeGreaterThan(reds.sortOrder);

    const ann = await newPlayer('ann');
    const bo = await newPlayer('bo', { teamId: blues.id });
    expect(ann.teamId).toBeNull();
    expect(bo.teamId).toBe(blues.id);

    const assigned = await t.call(routes.assignTeams, {
      cookie,
      body: {
        assignments: [
          { playerId: ann.id, teamId: reds.id },
          { playerId: bo.id, teamId: reds.id },
        ],
      },
    });
    expect(assigned.status).toBe(200);
    expect(
      assigned.body
        .filter((p: any) => p.teamId === reds.id)
        .map((p: any) => p.username)
        .sort(),
    ).toEqual(['ann', 'bo']);

    const listed = await t.call(routes.listPlayers, { cookie });
    expect(listed.body.find((p: any) => p.username === 'ann').teamId).toBe(reds.id);
    expect((await t.call(routes.listTeams, { cookie })).body.map((x: any) => x.name)).toEqual(['Reds', 'Blues']);
  });

  it('reorders teams and returns the full list', async () => {
    const [first, second] = (await t.call(routes.listTeams, { cookie })).body;
    const reordered = await t.call(routes.reorderTeams, { cookie, body: { ids: [second.id, first.id] } });
    expect(reordered.body.map((x: any) => x.id)).toEqual([second.id, first.id]);
    expect((await t.call(routes.listTeams, { cookie })).body.map((x: any) => x.id)).toEqual([second.id, first.id]);
  });

  it('frees players and drops results when their team is deleted', async () => {
    const team = await newTeam('Greens', '#4cd964');
    const member = await newPlayer('gus', { teamId: team.id });
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Sack Race' } })).body;
    await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: { ranks: [{ teamId: team.id, rank: 1 }] } });

    expect((await t.call(routes.deleteTeam, { cookie, params: { id: team.id } })).status).toBe(200);
    const players = (await t.call(routes.listPlayers, { cookie })).body;
    expect(players.find((p: any) => p.id === member.id).teamId).toBeNull();
    expect((await t.call(routes.listResults, { cookie })).body.filter((r: any) => r.teamId === team.id)).toEqual([]);
  });

  it('rejects duplicate usernames and unknown teams', async () => {
    await newPlayer('dup');
    const duplicate = await t.call(routes.createPlayer, { cookie, body: { name: 'Dup 2', username: 'dup', pin: '2222' } });
    expect(duplicate.status).toBe(409);
    const ghostTeam = await t.call(routes.createPlayer, { cookie, body: { name: 'X', username: 'xx', pin: '2222', teamId: 'nope' } });
    expect(ghostTeam.status).toBe(404);
  });

  it('lets a player change PIN, then only the new PIN logs in', async () => {
    const person = await newPlayer('pin-person');
    await t.call(routes.updatePlayer, { cookie, params: { id: person.id }, body: { pin: '777777' } });
    const oldPin = await t.call(routes.login, { body: { room: 'rc2026', username: 'pin-person', pin: '1111' } });
    const newPin = await t.call(routes.login, { body: { room: 'rc2026', username: 'pin-person', pin: '777777' } });
    expect([oldPin.status, newPin.status]).toEqual([401, 200]);
  });

  it('returns 404 for a missing player', async () => {
    const response = await t.call(routes.updatePlayer, { cookie, params: { id: 'missing' }, body: { name: 'Ghost' } });
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Player not found.', code: 'playerNotFound' });
  });
});
