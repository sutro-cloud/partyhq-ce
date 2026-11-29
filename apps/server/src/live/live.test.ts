import { COUNTDOWN_MS, INITIAL_VIDEO_CONTROL, routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { LiveStore } from './store.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

describe('live show', () => {
  it('walks overview, start, pause, resume, finish with absolute timestamps from the games table', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Relay', durationSec: 30 } })).body;
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });

    expect((await t.call(routes.getLive, { cookie })).body.state).toEqual({ phase: 'lobby' });
    expect((await command({ type: 'video', playing: true })).status).toBe(409);
    expect((await command({ type: 'overview', gameId: game.id })).body.state).toEqual({
      phase: 'overview',
      gameId: game.id,
      tiebreak: null,
      video: INITIAL_VIDEO_CONTROL,
    });
    const controlled = (await command({ type: 'video', playing: true, fullscreen: true, seekBySec: -10 })).body.state;
    expect(controlled.video).toEqual({ playing: true, fullscreen: true, seek: { id: 1, bySec: -10 } });
    expect((await command({ type: 'video', seekBySec: 9999 })).status).toBe(400);

    const before = Date.now();
    const started = (await command({ type: 'start' })).body;
    expect(started.state).toMatchObject({ phase: 'playing', gameId: game.id, durationMs: 30_000 });
    expect(started.state.goAt).toBeGreaterThanOrEqual(before + COUNTDOWN_MS);
    expect(started.state.endsAt - started.state.goAt).toBe(30_000);
    expect(started.serverNow).toBeGreaterThanOrEqual(before);

    const paused = (await command({ type: 'pause' })).body.state;
    expect(paused.phase).toBe('paused');
    expect(paused.remainingMs).toBeLessThanOrEqual(30_000);

    expect((await command({ type: 'resume' })).body.state.phase).toBe('playing');
    expect((await command({ type: 'finish' })).body.state).toEqual({ phase: 'results', gameId: game.id, tiebreak: null, checkpoints: [] });
    expect((await command({ type: 'podium' })).body.state).toEqual({ phase: 'podium' });
  });

  it("takes checkpoints only for the lineup's teams, and moves to results once they have all finished", async () => {
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });
    const [red, blue, gold] = await Promise.all(
      ['Red', 'Blue', 'Gold'].map(async (name) => (await t.call(routes.createTeam, { cookie, body: { name, color: '#ff4d4d' } })).body),
    );
    const ana = (await t.call(routes.createPlayer, { cookie, body: { name: 'Ana', username: 'ana', pin: '1234', teamId: red.id } })).body;
    const bo = (await t.call(routes.createPlayer, { cookie, body: { name: 'Bo', username: 'bo', pin: '1234', teamId: blue.id } })).body;
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Sack Race', type: 'stopwatch', ranking: 'first-loses', durationSec: 120 } })).body;
    expect(game).toMatchObject({ type: 'stopwatch', ranking: 'first-loses', durationSec: 120 });
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { participants: [ana.id, bo.id] } });

    await command({ type: 'overview', gameId: game.id });
    const started = (await command({ type: 'start' })).body.state;
    expect((await command({ type: 'checkpoint', teamId: blue.id })).body.error).toBe('Wait for GO.');
    // Wait out the 3, 2, 1 so checkpoints count.
    await new Promise((resolve) => setTimeout(resolve, started.goAt - Date.now() + 50));

    expect((await command({ type: 'checkpoint', teamId: gold.id })).status).toBe(409);
    const first = (await command({ type: 'checkpoint', teamId: blue.id })).body.state;
    expect(first).toMatchObject({ phase: 'playing', checkpoints: [{ teamId: blue.id }] });
    const done = (await command({ type: 'checkpoint', teamId: red.id })).body.state;
    expect(done.phase).toBe('results');
    expect(done.checkpoints.map((c: { teamId: string }) => c.teamId)).toEqual([blue.id, red.id]);
  }, 10_000);

  it("plays Guess the word one team at a time, drawing from the game's own word pool", async () => {
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });
    const empty = (await t.call(routes.createGame, { cookie, body: { name: 'No Words', type: 'guess' } })).body;
    await command({ type: 'overview', gameId: empty.id });
    expect((await command({ type: 'start' })).body.error).toBe('Add some words to this game first.');

    const game = (
      await t.call(routes.createGame, { cookie, body: { name: 'Charades', type: 'guess', durationSec: 45, words: [' Turkey trot ', 'Pumpkin pie'] } })
    ).body;
    expect(game.words).toEqual(['Turkey trot', 'Pumpkin pie']);
    await command({ type: 'overview', gameId: game.id });
    const turn = (await command({ type: 'start' })).body.state;
    expect(turn).toMatchObject({ phase: 'turn', index: 0, word: null, durationMs: 45_000 });
    const drawn = (await command({ type: 'draw' })).body.state;
    expect(['Turkey trot', 'Pumpkin pie']).toContain(drawn.word);
    const guessed = (await command({ type: 'guessed' })).body.state;
    expect(guessed.checkpoints).toEqual([{ teamId: turn.rounds[0][0], atMs: expect.any(Number) }]);
    expect(guessed.phase === 'results' || guessed.index === 1).toBe(true);
  });

  it('defaults the play mode by type, and starts a one-at-a-time countdown with a turn per team', async () => {
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });
    expect((await t.call(routes.createGame, { cookie, body: { name: 'Words', type: 'guess', words: ['pie'] } })).body.playMode).toBe('turns');
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Relay', type: 'countdown' } })).body;
    expect(game.playMode).toBe('together');
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { playMode: 'turns', participants: null } });
    await command({ type: 'overview', gameId: game.id });
    const turn = (await command({ type: 'start' })).body.state;
    expect(turn.phase).toBe('turn');
    expect(turn.rounds.every((round: string[]) => round.length === 1)).toBe(true);
    expect((await command({ type: 'startRound' })).body.state.timer.state).toBe('running');
  });

  it('runs random action for everybody: shows an action, then puts a player out', async () => {
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });
    const reds = (await t.call(routes.createTeam, { cookie, body: { name: 'Reds', color: '#d62839' } })).body;
    const blues = (await t.call(routes.createTeam, { cookie, body: { name: 'Blues', color: '#1f7ae0' } })).body;
    const ann = (await t.call(routes.createPlayer, { cookie, body: { name: 'Ann', username: 'ann', pin: '1111', teamId: reds.id } })).body;
    await t.call(routes.createPlayer, { cookie, body: { name: 'Bo', username: 'bo', pin: '2222', teamId: blues.id } });
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Simon says', type: 'randomaction', words: ['Turkey', 'Gravy'] } })).body;
    await command({ type: 'overview', gameId: game.id });
    expect((await command({ type: 'start' })).body.state).toMatchObject({ phase: 'action', action: null });
    expect(['Turkey', 'Gravy']).toContain((await command({ type: 'showAction' })).body.state.action);
    const out = (await command({ type: 'out', playerId: ann.id })).body.state;
    expect(out.outs).toEqual([{ playerId: ann.id, round: 1 }]);
    expect(out.checkpoints).toMatchObject([{ teamId: reds.id, round: 1 }]);
    await command({ type: 'finish' });
  });

  it('plays hot potato with only the picked players when the game has a lineup', async () => {
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie, body });
    const golds = (await t.call(routes.createTeam, { cookie, body: { name: 'Golds', color: '#ffc93c' } })).body;
    const greens = (await t.call(routes.createTeam, { cookie, body: { name: 'Greens', color: '#3cb371' } })).body;
    const cy = (await t.call(routes.createPlayer, { cookie, body: { name: 'Cy', username: 'cy', pin: '3333', teamId: golds.id } })).body;
    const di = (await t.call(routes.createPlayer, { cookie, body: { name: 'Di', username: 'di', pin: '4444', teamId: golds.id } })).body;
    const ed = (await t.call(routes.createPlayer, { cookie, body: { name: 'Ed', username: 'ed', pin: '5555', teamId: greens.id } })).body;
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Loop', type: 'hotpotato' } })).body;
    await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { participants: [cy.id, ed.id] } });
    await t.call(routes.setGameMusicLink, { cookie, params: { id: game.id }, body: { url: 'https://youtu.be/dQw4w9WgXcQ' } });
    await command({ type: 'overview', gameId: game.id });
    await command({ type: 'start' });
    await command({ type: 'pause' });
    expect((await command({ type: 'out', playerId: di.id })).body.error).toBe("That player isn't in this game.");
    // Cy was the only Gold picked, so the Golds are out at once.
    expect((await command({ type: 'out', playerId: cy.id })).body.state.checkpoints).toMatchObject([{ teamId: golds.id }]);
    await command({ type: 'finish' });
  });

  it('refuses to start hot potato without a song', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Potato', type: 'hotpotato' } })).body;
    await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: game.id } });
    const started = await t.call(routes.liveCommand, { cookie, body: { type: 'start' } });
    expect(started.status).toBe(409);
    expect(started.body.error).toBe('Hot potato needs a song: give the game one, or set a default song in Settings.');
  });

  it('answers 409 with a message for a command that does not fit the phase', async () => {
    await t.call(routes.liveCommand, { cookie, body: { type: 'lobby' } });
    const response = await t.call(routes.liveCommand, { cookie, body: { type: 'pause' } });
    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'Nothing is running.', code: 'nothingRunning' });

    const unknownGame = await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: 'ghost' } });
    expect(unknownGame.status).toBe(409);
  });

  it('rejects live commands from players', async () => {
    await t.call(routes.createPlayer, { cookie, body: { name: 'Kit', username: 'kit', pin: '1234' } });
    const response = await t.call(routes.liveCommand, { cookie: t.cookieFor('kit'), body: { type: 'lobby' } });
    expect(response.status).toBe(403);
  });

  it('resumes on the same screen after a restart', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Persist' } })).body;
    await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: game.id } });
    expect(new LiveStore(t.db, t.roomId).snapshot().state).toEqual({ phase: 'overview', gameId: game.id, tiebreak: null, video: INITIAL_VIDEO_CONTROL });
  });
});
