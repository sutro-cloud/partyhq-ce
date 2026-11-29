import { randomUUID } from 'node:crypto';
import { ACTIONS_MAX, GUESS_WORDS_MAX, MATERIALS_MAX, MAX_GAMES, MAX_PLAYERS, MAX_TEAM_SIZE, routes } from '@playgiving/shared';
import { players } from '@playgiving/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeEach(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterEach(() => t.stop());

/** Players straight into the room, skipping the PIN hashing that makes the route slow. */
const fill = (count: number, teamId: string | null = null) =>
  Array.from({ length: count }, (_, i) => {
    const id = randomUUID();
    t.db
      .insert(players)
      .values({ id, roomId: t.roomId, name: `P${i}`, username: `fill.${randomUUID().slice(0, 8)}`, pinHash: 'x', role: 'player', teamId })
      .run();
    return id;
  });
const team = async (name: string) => (await t.call(routes.createTeam, { cookie, body: { name, color: '#ff4d4d' } })).body.id as string;
const newPlayer = (username: string, teamId?: string) =>
  t.call(routes.createPlayer, { cookie, body: { name: username, username, pin: '1234', ...(teamId && { teamId }) } });

describe('room and team limits', () => {
  it(`holds up to ${MAX_PLAYERS} players in a room, the host included`, async () => {
    fill(MAX_PLAYERS - 2);
    expect((await newPlayer('last.one')).status).toBe(200);
    const refused = await newPlayer('one.too.many');
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('roomFull');
  });

  it(`holds up to ${MAX_TEAM_SIZE} players on a team, however they get there`, async () => {
    const [red, blue] = [await team('Red'), await team('Blue')];
    const reds = fill(MAX_TEAM_SIZE, red);
    const [stray] = fill(1);
    expect((await newPlayer('new.red', red)).body.code).toBe('teamFull');
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: stray! }, body: { teamId: red } })).body).toMatchObject({
      code: 'teamFull',
      error: expect.stringContaining('Red'),
    });
    // A swap keeps Red at ten, so it goes through; Red gaining one without losing one does not.
    const swap = await t.call(routes.assignTeams, {
      cookie,
      body: {
        assignments: [
          { playerId: reds[0]!, teamId: blue },
          { playerId: stray!, teamId: red },
        ],
      },
    });
    expect(swap.status).toBe(200);
    expect((await t.call(routes.assignTeams, { cookie, body: { assignments: [{ playerId: reds[0]!, teamId: red }] } })).body.code).toBe('teamFull');
    // Leaving a full team and saving a player who stays put are always fine.
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: reds[1]! }, body: { teamId: null } })).status).toBe(200);
    expect((await t.call(routes.updatePlayer, { cookie, params: { id: reds[2]! }, body: { teamId: red, name: 'Still Red' } })).status).toBe(200);
  });

  it(`holds up to ${MAX_GAMES} games in a room, from the library too`, async () => {
    for (let i = 0; i < MAX_GAMES; i++) await t.call(routes.createGame, { cookie, body: { name: `Game ${i}` } });
    expect((await t.call(routes.createGame, { cookie, body: { name: 'One more' } })).body.code).toBe('gamesFull');
    expect((await t.call(routes.createGameFromTemplate, { cookie, body: { templateId: 'copy-that' } })).body.code).toBe('gamesFull');
  });

  it(`holds up to ${GUESS_WORDS_MAX} words to guess, ${ACTIONS_MAX} actions and ${ACTIONS_MAX} throw-off words, and ${MATERIALS_MAX} materials`, async () => {
    const list = (n: number, prefix = 'w') => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
    const create = (body: Record<string, unknown>) => t.call(routes.createGame, { cookie, body: { name: 'Limits', ...body } });
    expect((await create({ type: 'guess', words: list(GUESS_WORDS_MAX) })).status).toBe(200);
    expect((await create({ type: 'guess', words: list(GUESS_WORDS_MAX + 1) })).status).toBe(400);
    expect((await create({ type: 'randomaction', words: list(ACTIONS_MAX), decoys: list(ACTIONS_MAX, 'd') })).status).toBe(200);
    expect((await create({ type: 'randomaction', words: list(ACTIONS_MAX + 1) })).body.code).toBe('tooManyWords');
    expect((await create({ type: 'randomaction', words: ['Jump'], decoys: list(ACTIONS_MAX + 1, 'd') })).body.code).toBe('tooManyDecoys');
    // Turning a long Guess the word list into Random action is refused: the list is too long for actions.
    const guess = (await create({ type: 'guess', words: list(30) })).body;
    expect((await t.call(routes.updateGame, { cookie, params: { id: guess.id }, body: { type: 'randomaction' } })).body.code).toBe('tooManyWords');
    const items = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Item ${i}`, perTeam: false, ready: false }));
    expect((await t.call(routes.updateGame, { cookie, params: { id: guess.id }, body: { materials: items(MATERIALS_MAX) } })).status).toBe(200);
    expect((await t.call(routes.updateGame, { cookie, params: { id: guess.id }, body: { materials: items(MATERIALS_MAX + 1) } })).status).toBe(400);
  });
});
