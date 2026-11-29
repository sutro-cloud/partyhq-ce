import { describe, expect, it } from 'vitest';
import { ranksFromCheckpoints, ranksFromWins, roundRobinSchedule, suggestedRanks } from './gameTypes.ts';
import { GameId, PlayerId, TeamId, TiebreakId } from './ids.ts';
import { applyLiveCommand, COUNTDOWN_MS, formatClock, INITIAL_VIDEO_CONTROL, liveClock, potatoClock, turnClock, type LiveEnv, type LiveState } from './live.ts';

const pie = GameId.parse('pie');
const [red, blue, gold] = ['red', 'blue', 'gold'].map((id) => TeamId.parse(id)) as [TeamId, TeamId, TeamId];
const words = GameId.parse('words');
const robin = GameId.parse('robin');
const env = (now: number, pick = 0): LiveEnv => ({
  now,
  game: ({ gameId: id }) =>
    id === pie
      ? { type: 'countdown', playMode: 'together', durationMs: 60_000, teamIds: [red, blue, gold], words: [], decoys: [], rosters: [], hasMusic: false }
      : id === words
        ? {
            type: 'guess',
            playMode: 'turns',
            durationMs: 30_000,
            teamIds: [red, blue, gold],
            words: ['turkey', 'gravy', 'pie', 'stuffing'],
            decoys: [],
            rosters: [],
            hasMusic: false,
          }
        : id === robin
          ? { type: 'roundrobin', playMode: 'together', durationMs: 60_000, teamIds: [red, blue, gold], words: [], decoys: [], rosters: [], hasMusic: false }
          : null,
  random: () => pick,
});

function run(state: LiveState, ...steps: Array<[Parameters<typeof applyLiveCommand>[1], number]>): LiveState {
  return steps.reduce((current, [command, now]) => {
    const result = applyLiveCommand(current, command, env(now));
    if (!result.ok) throw new Error(result.error.key);
    return result.state;
  }, state);
}

describe('applyLiveCommand', () => {
  it('starts a selected game after the countdown and ends it one duration later', () => {
    const state = run({ phase: 'lobby' }, [{ type: 'overview', gameId: pie }, 0], [{ type: 'start' }, 1000]);
    expect(state).toEqual({
      phase: 'playing',
      gameId: pie,
      tiebreak: null,
      goAt: 1000 + COUNTDOWN_MS,
      endsAt: 1000 + COUNTDOWN_MS + 60_000,
      durationMs: 60_000,
      checkpoints: [],
      word: null,
      used: [],
    });
  });

  it('refuses to start without a game', () => {
    expect(applyLiveCommand({ phase: 'lobby' }, { type: 'start' }, env(0))).toEqual({ ok: false, error: { key: 'pickGameFirst' } });
  });

  it('shows the tour of the app from the lobby, and goes back or on to a game from it', () => {
    const tour = run({ phase: 'lobby' }, [{ type: 'tour' }, 0]);
    expect(tour).toEqual({ phase: 'tour' });
    expect(applyLiveCommand(tour, { type: 'start' }, env(0))).toEqual({ ok: false, error: { key: 'pickGameFirst' } });
    expect(run(tour, [{ type: 'lobby' }, 1000])).toEqual({ phase: 'lobby' });
    expect(run(tour, [{ type: 'overview', gameId: pie }, 1000])).toMatchObject({ phase: 'overview', gameId: pie });
  });

  it('refuses unknown games', () => {
    const result = applyLiveCommand({ phase: 'lobby' }, { type: 'overview', gameId: GameId.parse('nope') }, env(0));
    expect(result.ok).toBe(false);
  });

  it('keeps the remaining time across a pause and replays the countdown on resume', () => {
    const playing = run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0]);
    const paused = run(playing, [{ type: 'pause' }, COUNTDOWN_MS + 20_000]);
    expect(paused).toEqual({ phase: 'paused', gameId: pie, tiebreak: null, remainingMs: 40_000, durationMs: 60_000, checkpoints: [], word: null, used: [] });

    const resumed = run(paused, [{ type: 'resume' }, 500_000]);
    expect(resumed).toEqual({
      phase: 'playing',
      gameId: pie,
      tiebreak: null,
      goAt: 500_000 + COUNTDOWN_MS,
      endsAt: 500_000 + COUNTDOWN_MS + 40_000,
      durationMs: 60_000,
      checkpoints: [],
      word: null,
      used: [],
    });
  });

  it('pausing during the countdown keeps the full duration', () => {
    const paused = run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0], [{ type: 'pause' }, 1000]);
    expect(paused).toMatchObject({ phase: 'paused', remainingMs: 60_000 });
  });

  it('cannot pause once time is up', () => {
    const playing = run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0]);
    expect(applyLiveCommand(playing, { type: 'pause' }, env(COUNTDOWN_MS + 60_000)).ok).toBe(false);
  });

  it('finishes into results and can replay the same game from there', () => {
    const results = run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0], [{ type: 'finish' }, 10_000]);
    expect(results).toEqual({ phase: 'results', gameId: pie, tiebreak: null, checkpoints: [] });
    expect(run(results, [{ type: 'start' }, 20_000])).toMatchObject({ phase: 'playing', goAt: 20_000 + COUNTDOWN_MS });
  });

  it('navigation commands work from any phase', () => {
    const paused = run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0], [{ type: 'pause' }, 5000]);
    expect(run(paused, [{ type: 'podium' }, 6000])).toEqual({ phase: 'podium' });
    expect(run(paused, [{ type: 'lobby' }, 6000])).toEqual({ phase: 'lobby' });
  });
});

describe('checkpoints', () => {
  const started = () => run({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0]);
  const go = COUNTDOWN_MS;

  it('stamps each team with game time, not counting pauses', () => {
    const state = run(
      started(),
      [{ type: 'checkpoint', teamId: blue }, go + 12_000],
      [{ type: 'pause' }, go + 20_000],
      [{ type: 'resume' }, 100_000],
      [{ type: 'checkpoint', teamId: red }, 100_000 + go + 5000],
    );
    expect(state).toMatchObject({
      phase: 'playing',
      checkpoints: [
        { teamId: blue, atMs: 12_000 },
        { teamId: red, atMs: 25_000 },
      ],
    });
  });

  it('refuses checkpoints before GO and for teams not in the game, and ignores a second tap', () => {
    expect(applyLiveCommand(started(), { type: 'checkpoint', teamId: red }, env(1000))).toEqual({ ok: false, error: { key: 'waitForGo' } });
    expect(applyLiveCommand(started(), { type: 'checkpoint', teamId: TeamId.parse('ghost') }, env(go + 1)).ok).toBe(false);
    const once = run(started(), [{ type: 'checkpoint', teamId: red }, go + 1000]);
    expect(run(once, [{ type: 'checkpoint', teamId: red }, go + 9000])).toEqual(once);
  });

  it('undoes a checkpoint', () => {
    const state = run(started(), [{ type: 'checkpoint', teamId: red }, go + 1000], [{ type: 'uncheckpoint', teamId: red }, go + 2000]);
    expect(state).toMatchObject({ phase: 'playing', checkpoints: [] });
  });

  it('records a finish at the buzzer as the full time', () => {
    expect(run(started(), [{ type: 'checkpoint', teamId: gold }, go + 90_000])).toMatchObject({ checkpoints: [{ teamId: gold, atMs: 60_000 }] });
  });

  it('moves to results with the checkpoints once every team has finished', () => {
    const state = run(
      started(),
      [{ type: 'checkpoint', teamId: gold }, go + 1000],
      [{ type: 'checkpoint', teamId: red }, go + 2000],
      [{ type: 'checkpoint', teamId: blue }, go + 3000],
    );
    expect(state).toEqual({
      phase: 'results',
      gameId: pie,
      tiebreak: null,
      checkpoints: [
        { teamId: gold, atMs: 1000 },
        { teamId: red, atMs: 2000 },
        { teamId: blue, atMs: 3000 },
      ],
    });
  });

  it('carries checkpoints into results when the host finishes early', () => {
    const state = run(started(), [{ type: 'checkpoint', teamId: red }, go + 1000], [{ type: 'finish' }, go + 5000]);
    expect(state).toEqual({ phase: 'results', gameId: pie, tiebreak: null, checkpoints: [{ teamId: red, atMs: 1000 }] });
  });
});

describe('Guess the word turns', () => {
  const begin = () => run({ phase: 'overview', gameId: words, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0]);

  it('starts with the first team waiting for a word', () => {
    expect(begin()).toEqual({
      phase: 'turn',
      gameId: words,
      tiebreak: null,
      rounds: [[red], [blue], [gold]],
      index: 0,
      word: null,
      used: [],
      timer: { state: 'idle' },
      durationMs: 30_000,
      checkpoints: [],
    });
  });

  it("draws a word and starts the team's stopwatch, then a guess stamps the time and passes the turn", () => {
    const drawn = run(begin(), [{ type: 'draw' }, 1000]);
    expect(drawn).toMatchObject({ word: 'turkey', used: ['turkey'], timer: { state: 'running', endsAt: 31_000 } });
    if (drawn.phase !== 'turn') throw new Error('expected a turn');
    expect(turnClock(drawn, 13_000)).toMatchObject({ stage: 'running', elapsedMs: 12_000, remainingMs: 18_000 });
    const next = run(drawn, [{ type: 'guessed' }, 13_000]);
    expect(next).toMatchObject({ phase: 'turn', index: 1, word: null, timer: { state: 'idle' }, checkpoints: [{ teamId: red, atMs: 12_000 }] });
  });

  it("never draws a word twice, re-draws without resetting the clock, and refuses a guess after time's up", () => {
    const drawn = run(begin(), [{ type: 'draw' }, 0]);
    const swapped = run(drawn, [{ type: 'redraw' }, 5000]);
    expect(swapped).toMatchObject({ word: 'gravy', used: ['turkey', 'gravy'], timer: { state: 'running', endsAt: 30_000 } });
    expect(applyLiveCommand(swapped, { type: 'guessed' }, env(30_000))).toEqual({ ok: false, error: { key: 'teamTimeUp' } });
    expect(applyLiveCommand(swapped, { type: 'redraw' }, env(31_000)).ok).toBe(false);
    const nextTeam = run(swapped, [{ type: 'nextTurn' }, 31_000], [{ type: 'draw' }, 32_000]);
    expect(nextTeam).toMatchObject({ index: 1, word: 'pie', checkpoints: [] });
  });

  it('keeps time out of a pause', () => {
    const paused = run(begin(), [{ type: 'draw' }, 0], [{ type: 'pause' }, 10_000]);
    expect(paused).toMatchObject({ timer: { state: 'paused', remainingMs: 20_000 } });
    const done = run(paused, [{ type: 'resume' }, 500_000], [{ type: 'guessed' }, 505_000]);
    expect(done).toMatchObject({ checkpoints: [{ teamId: red, atMs: 15_000 }] });
  });

  it('refuses to draw twice for one team, and to start without words', () => {
    const drawn = run(begin(), [{ type: 'draw' }, 0]);
    expect(applyLiveCommand(drawn, { type: 'draw' }, env(1000)).ok).toBe(false);
    const empty: LiveEnv = {
      ...env(0),
      game: () => ({ type: 'guess', playMode: 'turns', durationMs: 30_000, teamIds: [red], words: [], decoys: [], rosters: [], hasMusic: false }),
    };
    expect(applyLiveCommand({ phase: 'overview', gameId: words, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, { type: 'start' }, empty)).toEqual({
      ok: false,
      error: { key: 'addWordsFirst' },
    });
  });

  it('goes to results after the last team, with the fastest guess placed 1st', () => {
    const state = run(
      begin(),
      [{ type: 'draw' }, 0],
      [{ type: 'guessed' }, 20_000],
      [{ type: 'draw' }, 30_000],
      [{ type: 'nextTurn' }, 70_000],
      [{ type: 'draw' }, 80_000],
      [{ type: 'guessed' }, 88_000],
    );
    expect(state).toEqual({
      phase: 'results',
      gameId: words,
      tiebreak: null,
      checkpoints: [
        { teamId: red, atMs: 20_000 },
        { teamId: gold, atMs: 8000 },
      ],
    });
    if (state.phase !== 'results') throw new Error('expected results');
    expect(ranksFromCheckpoints(state.checkpoints, [red, blue, gold], 'first-wins')).toEqual([
      { teamId: gold, rank: 1 },
      { teamId: red, rank: 2 },
      { teamId: blue, rank: 3 },
    ]);
  });
});

describe('play modes', () => {
  const custom =
    (game: Partial<ReturnType<LiveEnv['game']> & object>) =>
    (now: number, pick = 0): LiveEnv => ({
      now,
      random: () => pick,
      game: () => ({
        type: 'countdown',
        playMode: 'together',
        durationMs: 60_000,
        teamIds: [red, blue, gold],
        words: [],
        decoys: [],
        rosters: [],
        hasMusic: false,
        ...game,
      }),
    });
  const play = (makeEnv: (now: number) => LiveEnv, ...steps: Array<[Parameters<typeof applyLiveCommand>[1], number]>) =>
    steps.reduce<LiveState>(
      (state, [command, now]) => {
        const result = applyLiveCommand(state, command, makeEnv(now));
        if (!result.ok) throw new Error(result.error.key);
        return result.state;
      },
      { phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL },
    );

  it('gives each team its own turn and clock in a countdown played one at a time', () => {
    const turns = custom({ playMode: 'turns' });
    const begun = play(turns, [{ type: 'start' }, 0]);
    expect(begun).toMatchObject({ phase: 'turn', rounds: [[red], [blue], [gold]], index: 0, timer: { state: 'idle' } });
    expect(applyLiveCommand(begun, { type: 'draw' }, turns(1)).ok).toBe(false);
    const state = play(turns, [{ type: 'start' }, 0], [{ type: 'startRound' }, 1000], [{ type: 'won', teamId: red }, 21_000]);
    expect(state).toMatchObject({ phase: 'turn', index: 1, timer: { state: 'idle' }, checkpoints: [{ teamId: red, atMs: 20_000 }] });
    expect(applyLiveCommand(state, { type: 'won', teamId: gold }, turns(22_000)).ok).toBe(false);
  });

  it('puts one word in front of every team in a Guess the word game played all at once', () => {
    const together = custom({ type: 'guess', playMode: 'together', durationMs: 30_000, words: ['turkey', 'gravy'] });
    const begun = play(together, [{ type: 'start' }, 0]);
    expect(begun).toMatchObject({ phase: 'playing', word: 'turkey', used: ['turkey'], checkpoints: [] });
    const swapped = play(together, [{ type: 'start' }, 0], [{ type: 'redraw' }, COUNTDOWN_MS + 2000]);
    expect(swapped).toMatchObject({ phase: 'playing', word: 'gravy', used: ['turkey', 'gravy'], endsAt: COUNTDOWN_MS + 30_000 });
    const guessed = play(together, [{ type: 'start' }, 0], [{ type: 'checkpoint', teamId: blue }, COUNTDOWN_MS + 9000]);
    expect(guessed).toMatchObject({ phase: 'playing', word: 'turkey', checkpoints: [{ teamId: blue, atMs: 9000 }] });
  });
});

describe('hot potato', () => {
  const ana = 'ana' as PlayerId;
  const ben = 'ben' as PlayerId;
  const cat = 'cat' as PlayerId;
  const dan = 'dan' as PlayerId;
  const eve = 'eve' as PlayerId;
  const rosters = [
    { teamId: red, playerIds: [ana, ben] },
    { teamId: blue, playerIds: [cat] },
    { teamId: gold, playerIds: [dan, eve] },
  ];
  // random() = 0 makes every stretch the shortest: a third of 30 seconds.
  const potato = (now: number, hasMusic = true): LiveEnv => ({
    now,
    random: () => 0,
    game: () => ({ type: 'hotpotato', playMode: 'together', durationMs: 30_000, teamIds: [red, blue, gold], words: [], decoys: [], rosters, hasMusic }),
  });
  const run = (...steps: Array<[Parameters<typeof applyLiveCommand>[1], number]>) =>
    steps.reduce<LiveState>(
      (state, [command, now]) => {
        const result = applyLiveCommand(state, command, potato(now));
        if (!result.ok) throw new Error(result.error.key);
        return result.state;
      },
      { phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL },
    );

  it('needs a song', () => {
    expect(applyLiveCommand({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, { type: 'start' }, potato(0, false))).toEqual({
      ok: false,
      error: { key: 'potatoNeedsSong' },
    });
  });

  it('plays the music until a random stop, then holds until the host resumes', () => {
    const begun = run([{ type: 'start' }, 0]);
    expect(begun).toMatchObject({ phase: 'potato', round: 0, resumedAt: 0, stopsAt: 10_000 });
    if (begun.phase !== 'potato') throw new Error();
    expect(potatoClock(begun, 4000)).toEqual({ stage: 'music', playedMs: 4000 });
    expect(potatoClock(begun, 60_000)).toEqual({ stage: 'stopped', playedMs: 10_000 });
    expect(applyLiveCommand(begun, { type: 'out', playerId: ana }, potato(5000))).toEqual({ ok: false, error: { key: 'waitForMusicStop' } });
    expect(applyLiveCommand(begun, { type: 'resume' }, potato(5000))).toEqual({ ok: false, error: { key: 'musicStillPlaying' } });
    const again = run([{ type: 'start' }, 0], [{ type: 'resume' }, 15_000]);
    expect(again).toMatchObject({ round: 1, playedMs: 10_000, resumedAt: 15_000, stopsAt: 25_000 });
  });

  it('lets the host stop the music early', () => {
    expect(run([{ type: 'start' }, 0], [{ type: 'pause' }, 2000])).toMatchObject({ stopsAt: 2000 });
  });

  it('stamps a team out when its last player goes, and allows undoing only this round', () => {
    const state = run(
      [{ type: 'start' }, 0],
      [{ type: 'out', playerId: ana }, 11_000],
      [{ type: 'resume' }, 12_000],
      [{ type: 'out', playerId: ben }, 30_000],
      [{ type: 'out', playerId: cat }, 30_000],
    );
    expect(state).toMatchObject({
      round: 1,
      checkpoints: [
        { teamId: red, atMs: 20_000, round: 1 },
        { teamId: blue, atMs: 20_000, round: 1 },
      ],
    });
    expect(applyLiveCommand(state, { type: 'backIn', playerId: ana }, potato(31_000))).toEqual({ ok: false, error: { key: 'wentOutEarlier' } });
    const undone = applyLiveCommand(state, { type: 'backIn', playerId: ben }, potato(31_000));
    expect(undone.ok && undone.state).toMatchObject({ checkpoints: [{ teamId: blue }] });
  });

  it('ends with one team standing: it takes 1st, then the latest out', () => {
    const state = run(
      [{ type: 'start' }, 0],
      [{ type: 'out', playerId: cat }, 11_000],
      [{ type: 'resume' }, 12_000],
      [{ type: 'out', playerId: ana }, 30_000],
      [{ type: 'out', playerId: ben }, 30_000],
    );
    expect(applyLiveCommand(state, { type: 'resume' }, potato(31_000))).toEqual({ ok: false, error: { key: 'oneTeamLeft' } });
    if (state.phase !== 'potato') throw new Error();
    expect(suggestedRanks({ type: 'hotpotato', ranking: 'first-wins' }, state.checkpoints, [red, blue, gold])).toEqual([
      { teamId: gold, rank: 1 },
      { teamId: red, rank: 2 },
      { teamId: blue, rank: 3 },
    ]);
  });
});

describe('random action', () => {
  const ana = 'ana' as PlayerId;
  const ben = 'ben' as PlayerId;
  const cat = 'cat' as PlayerId;
  const dan = 'dan' as PlayerId;
  const rosters = [
    { teamId: red, playerIds: [ana, ben] },
    { teamId: blue, playerIds: [cat] },
    { teamId: gold, playerIds: [dan] },
  ];
  const actions = (now: number, pick = 0, words = ['Turkey', 'Gravy'], decoys = ['Monkey', 'Navy']): LiveEnv => ({
    now,
    random: () => pick,
    game: () => ({ type: 'randomaction', playMode: 'together', durationMs: 60_000, teamIds: [red, blue, gold], words, decoys, rosters, hasMusic: false }),
  });
  const run = (...steps: Array<[Parameters<typeof applyLiveCommand>[1], number]>) =>
    steps.reduce<LiveState>(
      (state, [command, now]) => {
        const result = applyLiveCommand(state, command, actions(now));
        if (!result.ok) throw new Error(result.error.key);
        return result.state;
      },
      { phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL },
    );

  it('needs actions', () => {
    expect(applyLiveCommand({ phase: 'overview', gameId: pie, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, { type: 'start' }, actions(0, 0, []))).toEqual({
      ok: false,
      error: { key: 'addActionsFirst' },
    });
  });

  it('shows a random action each time, repeats included', () => {
    const begun = run([{ type: 'start' }, 1000]);
    expect(begun).toMatchObject({ phase: 'action', round: 0, action: null, startedAt: 1000 });
    const twice = run([{ type: 'start' }, 1000], [{ type: 'showAction' }, 2000], [{ type: 'showAction' }, 3000]);
    expect(twice).toMatchObject({ round: 2, action: 'Turkey' });
    const gravy = applyLiveCommand(twice, { type: 'showAction' }, actions(4000, 0.9));
    expect(gravy.ok && gravy.state).toMatchObject({ round: 3, action: 'Gravy' });
  });

  it('keeps throw-off words to their own button, as rounds of their own', () => {
    const fooled = run([{ type: 'start' }, 1000], [{ type: 'showAction' }, 2000], [{ type: 'showDecoy' }, 3000]);
    expect(fooled).toMatchObject({ round: 2, action: 'Monkey', decoy: true });
    const navy = applyLiveCommand(fooled, { type: 'showDecoy' }, actions(4000, 0.9));
    expect(navy.ok && navy.state).toMatchObject({ round: 3, action: 'Navy', decoy: true });
    for (const pick of [0, 0.3, 0.6, 0.99]) {
      const real = applyLiveCommand(fooled, { type: 'showAction' }, actions(4000, pick));
      expect(real.ok && ['Turkey', 'Gravy'].includes(real.state.phase === 'action' ? real.state.action! : '')).toBe(true);
      expect(real.ok && real.state).toMatchObject({ decoy: false });
    }
    const out = applyLiveCommand(fooled, { type: 'out', playerId: cat }, actions(5000));
    expect(out.ok && out.state).toMatchObject({ outs: [{ playerId: cat, round: 2 }] });
    expect(applyLiveCommand(fooled, { type: 'showDecoy' }, actions(4000, 0, ['Turkey'], []))).toEqual({ ok: false, error: { key: 'addThrowOffWordsFirst' } });
  });

  it('marks players out any time, stamps teams by time, and ranks the last team standing first', () => {
    const state = run(
      [{ type: 'start' }, 1000],
      [{ type: 'showAction' }, 2000],
      [{ type: 'out', playerId: cat }, 6000],
      [{ type: 'showAction' }, 7000],
      [{ type: 'out', playerId: ana }, 9000],
      [{ type: 'out', playerId: ben }, 12_000],
    );
    expect(state).toMatchObject({
      checkpoints: [
        { teamId: blue, atMs: 5000, round: 1 },
        { teamId: red, atMs: 11_000, round: 2 },
      ],
    });
    expect(applyLiveCommand(state, { type: 'showAction' }, actions(13_000))).toEqual({ ok: false, error: { key: 'oneTeamLeft' } });
    expect(applyLiveCommand(state, { type: 'backIn', playerId: cat }, actions(13_000))).toEqual({ ok: false, error: { key: 'wentOutEarlier' } });
    if (state.phase !== 'action') throw new Error();
    expect(suggestedRanks({ type: 'randomaction', ranking: 'first-wins' }, state.checkpoints, [red, blue, gold])).toEqual([
      { teamId: gold, rank: 1 },
      { teamId: red, rank: 2 },
      { teamId: blue, rank: 3 },
    ]);
  });

  it('keeps a checkpoint stamped when its team went out, even after other outs that round', () => {
    const state = run([{ type: 'start' }, 0], [{ type: 'showAction' }, 1000], [{ type: 'out', playerId: cat }, 2000], [{ type: 'out', playerId: ana }, 5000]);
    expect(state).toMatchObject({ checkpoints: [{ teamId: blue, atMs: 2000 }] });
  });
});

describe('round robin', () => {
  const teams = (n: number) => Array.from({ length: n }, (_, i) => TeamId.parse(String.fromCharCode(65 + i)));
  const names = (pairs: [TeamId, TeamId][]) => pairs.map((pair) => pair.join(''));

  it('plays three teams A–B, B–C, A–C', () => {
    expect(names(roundRobinSchedule(teams(3)))).toEqual(['AB', 'BC', 'AC']);
  });

  it.each([2, 4, 5, 6, 8])('plays every pair of %i teams exactly once, never three in a row', (n) => {
    const schedule = roundRobinSchedule(teams(n));
    expect(schedule).toHaveLength((n * (n - 1)) / 2);
    expect(new Set(schedule.map((pair) => [...pair].sort().join(''))).size).toBe(schedule.length);
    for (let i = 2; i < schedule.length; i++) {
      const three = [schedule[i - 2]!, schedule[i - 1]!, schedule[i]!];
      for (const team of schedule[i]!) expect(three.every((pair) => pair.includes(team))).toBe(false);
    }
  });

  it('ranks most wins first, then the faster total winning time', () => {
    const wins = [
      { teamId: red, atMs: 40_000 },
      { teamId: blue, atMs: 10_000 },
      { teamId: red, atMs: 30_000 },
      { teamId: blue, atMs: 20_000 },
    ];
    expect(ranksFromWins(wins, [red, blue, gold])).toEqual([
      { teamId: blue, rank: 1 },
      { teamId: red, rank: 2 },
      { teamId: gold, rank: 3 },
    ]);
  });

  it('runs matches in order: start the clock, tap the winner, and a match that times out has no winner', () => {
    const begun = run({ phase: 'overview', gameId: robin, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, [{ type: 'start' }, 0]);
    expect(begun).toMatchObject({
      phase: 'turn',
      rounds: [
        [red, blue],
        [blue, gold],
        [red, gold],
      ],
      index: 0,
      timer: { state: 'idle' },
    });
    expect(applyLiveCommand(begun, { type: 'won', teamId: red }, env(1000))).toEqual({ ok: false, error: { key: 'startRoundFirst' } });
    expect(applyLiveCommand(begun, { type: 'draw' }, env(1000)).ok).toBe(false);
    const started = run(begun, [{ type: 'startRound' }, 1000]);
    expect(applyLiveCommand(started, { type: 'won', teamId: gold }, env(2000))).toEqual({ ok: false, error: { key: 'teamNotInRound' } });
    const state = run(
      started,
      [{ type: 'won', teamId: blue }, 13_000],
      [{ type: 'startRound' }, 20_000],
      [{ type: 'nextTurn' }, 90_000],
      [{ type: 'startRound' }, 100_000],
      [{ type: 'won', teamId: gold }, 105_000],
    );
    expect(state).toEqual({
      phase: 'results',
      gameId: robin,
      tiebreak: null,
      checkpoints: [
        { teamId: blue, atMs: 12_000, round: 0 },
        { teamId: gold, atMs: 5000, round: 2 },
      ],
    });
  });

  it('needs two teams', () => {
    const lonely: LiveEnv = {
      ...env(0),
      game: () => ({ type: 'roundrobin', playMode: 'together', durationMs: 60_000, teamIds: [red], words: [], decoys: [], rosters: [], hasMusic: false }),
    };
    expect(applyLiveCommand({ phase: 'overview', gameId: robin, tiebreak: null, video: INITIAL_VIDEO_CONTROL }, { type: 'start' }, lonely)).toEqual({
      ok: false,
      error: { key: 'roundRobinNeedsTeams' },
    });
  });
});

describe('ranksFromCheckpoints', () => {
  const teams = [red, blue, gold];

  it('ranks the first to finish 1st by default, and teams that never finished last, together', () => {
    expect(ranksFromCheckpoints([{ teamId: blue, atMs: 5000 }], teams, 'first-wins')).toEqual([
      { teamId: blue, rank: 1 },
      { teamId: red, rank: 2 },
      { teamId: gold, rank: 2 },
    ]);
    expect(
      ranksFromCheckpoints(
        [
          { teamId: gold, atMs: 9000 },
          { teamId: red, atMs: 4000 },
          { teamId: blue, atMs: 7000 },
        ],
        teams,
        'first-wins',
      ),
    ).toEqual([
      { teamId: red, rank: 1 },
      { teamId: blue, rank: 2 },
      { teamId: gold, rank: 3 },
    ]);
  });

  it('ranks the first to finish last when finishing first is losing, and the survivors 1st', () => {
    expect(
      ranksFromCheckpoints(
        [
          { teamId: red, atMs: 3000 },
          { teamId: gold, atMs: 8000 },
        ],
        teams,
        'first-loses',
      ),
    ).toEqual([
      { teamId: blue, rank: 1 },
      { teamId: gold, rank: 2 },
      { teamId: red, rank: 3 },
    ]);
  });

  it('shares a place when teams finish at the same moment, and returns null when nobody finished', () => {
    expect(
      ranksFromCheckpoints(
        [
          { teamId: red, atMs: 1000 },
          { teamId: blue, atMs: 1000 },
          { teamId: gold, atMs: 2000 },
        ],
        teams,
        'first-wins',
      ),
    ).toEqual([
      { teamId: red, rank: 1 },
      { teamId: blue, rank: 1 },
      { teamId: gold, rank: 3 },
    ]);
    expect(ranksFromCheckpoints([], teams, 'first-wins')).toBeNull();
  });
});

describe('video control', () => {
  const overview = () => run({ phase: 'lobby' }, [{ type: 'overview', gameId: pie }, 0]);

  it('shows a new overview with the video paused, windowed, and unseeked', () => {
    expect(overview()).toEqual({ phase: 'overview', gameId: pie, tiebreak: null, video: { playing: false, fullscreen: false, seek: null } });
  });

  it('patches play and fullscreen and leaves the rest alone', () => {
    const state = run(overview(), [{ type: 'video', playing: true }, 1], [{ type: 'video', fullscreen: true }, 2]);
    expect(state).toMatchObject({ video: { playing: true, fullscreen: true, seek: null } });
  });

  it('numbers each seek so a screen applies it exactly once', () => {
    const state = run(overview(), [{ type: 'video', seekBySec: -10 }, 1], [{ type: 'video', seekBySec: 10 }, 2], [{ type: 'video', playing: true }, 3]);
    expect(state).toMatchObject({ video: { playing: true, seek: { id: 2, bySec: 10 } } });
  });

  it('refuses video commands outside the overview', () => {
    expect(applyLiveCommand({ phase: 'lobby' }, { type: 'video', playing: true }, env(0)).ok).toBe(false);
  });
});

describe('liveClock', () => {
  const playing: LiveState & { phase: 'playing' } = {
    phase: 'playing',
    gameId: pie,
    tiebreak: null,
    goAt: 3000,
    endsAt: 63_000,
    durationMs: 60_000,
    checkpoints: [],
    word: null,
    used: [],
  };

  it('counts 3, 2, 1 before go', () => {
    expect(liveClock(playing, 0)).toMatchObject({ stage: 'countdown', count: 3 });
    expect(liveClock(playing, 1500)).toMatchObject({ stage: 'countdown', count: 2 });
    expect(liveClock(playing, 2999)).toMatchObject({ stage: 'countdown', count: 1 });
  });

  it('runs between go and end, then reports time up', () => {
    expect(liveClock(playing, 33_000)).toEqual({ stage: 'running', elapsedMs: 30_000, remainingMs: 30_000, durationMs: 60_000, progress: 0.5 });
    expect(liveClock(playing, 63_000)).toEqual({ stage: 'timeup', durationMs: 60_000 });
  });

  it('reports progress while paused', () => {
    expect(
      liveClock({ phase: 'paused', gameId: pie, tiebreak: null, remainingMs: 15_000, durationMs: 60_000, checkpoints: [], word: null, used: [] }, 0),
    ).toMatchObject({ stage: 'paused', progress: 0.75 });
  });
});

describe('formatClock', () => {
  it('rounds up to whole seconds', () => {
    expect(formatClock(61_001)).toBe('1:02');
    expect(formatClock(59_000)).toBe('0:59');
    expect(formatClock(-5)).toBe('0:00');
  });
});

describe('tiebreakers', () => {
  const tie = TiebreakId.parse('tie');
  // A tiebreaker plays only the tied teams; the env answers with that lineup when asked with the tiebreaker.
  const tiebreakEnv = (now: number): LiveEnv => ({
    ...env(now),
    game: (on) => {
      const game = env(now).game({ ...on, tiebreak: null });
      if (!game || on.tiebreak === null) return game;
      return on.tiebreak === tie ? { ...game, teamIds: [red, blue] } : null;
    },
  });
  const step = (state: LiveState, command: Parameters<typeof applyLiveCommand>[1], now: number) => {
    const result = applyLiveCommand(state, command, tiebreakEnv(now));
    if (!result.ok) throw new Error(result.error.key);
    return result.state;
  };

  it('carries the tiebreaker from the overview to the results, with its lineup', () => {
    const overview = step({ phase: 'lobby' }, { type: 'overview', gameId: pie, tiebreak: tie }, 0);
    expect(overview).toMatchObject({ phase: 'overview', tiebreak: tie });
    const playing = step(overview, { type: 'start' }, 0);
    const paused = step(playing, { type: 'pause' }, COUNTDOWN_MS + 1000);
    const resumed = step(paused, { type: 'resume' }, COUNTDOWN_MS + 2000);
    expect([playing, paused, resumed].map((s) => 'tiebreak' in s && s.tiebreak)).toEqual([tie, tie, tie]);
    expect(applyLiveCommand(resumed, { type: 'checkpoint', teamId: gold }, tiebreakEnv(2 * COUNTDOWN_MS + 3000))).toEqual({
      ok: false,
      error: { key: 'teamNotInGame' },
    });
    const red1 = step(resumed, { type: 'checkpoint', teamId: red }, 2 * COUNTDOWN_MS + 3000);
    expect(step(red1, { type: 'checkpoint', teamId: blue }, 2 * COUNTDOWN_MS + 4000)).toMatchObject({ phase: 'results', tiebreak: tie });
  });

  it('plays turns and matches between the tied teams only', () => {
    const robinTurn = step(step({ phase: 'lobby' }, { type: 'overview', gameId: robin, tiebreak: tie }, 0), { type: 'start' }, 0);
    expect(robinTurn).toMatchObject({ phase: 'turn', tiebreak: tie, rounds: [[red, blue]] });
    const started = step(robinTurn, { type: 'startRound' }, 0);
    expect(step(started, { type: 'won', teamId: blue }, 5000)).toMatchObject({ phase: 'results', tiebreak: tie });
  });

  it('refuses a tiebreaker that no longer exists, and a plain overview clears it', () => {
    expect(applyLiveCommand({ phase: 'lobby' }, { type: 'overview', gameId: pie, tiebreak: TiebreakId.parse('gone') }, tiebreakEnv(0))).toEqual({
      ok: false,
      error: { key: 'gameGone' },
    });
    const overview = step({ phase: 'lobby' }, { type: 'overview', gameId: pie, tiebreak: tie }, 0);
    expect(step(overview, { type: 'overview', gameId: pie }, 0)).toMatchObject({ phase: 'overview', tiebreak: null });
  });
});

describe('the TV language for one screen', () => {
  it('switches the lobby, a game details, or the tour, and drops back to the room language on any move', () => {
    const lobby = run({ phase: 'lobby' }, [{ type: 'tvLanguage', language: 'ja' }, 0]);
    expect(lobby).toEqual({ phase: 'lobby', language: 'ja' });
    const overview = run(lobby, [{ type: 'overview', gameId: pie }, 0]);
    expect(overview).toMatchObject({ phase: 'overview' });
    expect('language' in overview && overview.language).toBeFalsy();
    const spanish = run(overview, [{ type: 'tvLanguage', language: 'es' }, 0], [{ type: 'video', playing: true }, 0]);
    expect(spanish).toMatchObject({ phase: 'overview', language: 'es', video: { playing: true } });
    expect(run(spanish, [{ type: 'lobby' }, 0])).toEqual({ phase: 'lobby' });
    expect(run(spanish, [{ type: 'start' }, 0])).not.toHaveProperty('language');
    const tour = run({ phase: 'lobby' }, [{ type: 'tour' }, 0], [{ type: 'tvLanguage', language: 'ar' }, 0]);
    expect(tour).toEqual({ phase: 'tour', language: 'ar' });
    expect(run(tour, [{ type: 'tvLanguage', language: null }, 0])).toEqual({ phase: 'tour', language: null });
  });

  it('refuses it while a game is on', () => {
    const playing = run({ phase: 'lobby' }, [{ type: 'overview', gameId: pie }, 0], [{ type: 'start' }, 0]);
    expect(applyLiveCommand(playing, { type: 'tvLanguage', language: 'fr' }, env(0))).toEqual({ ok: false, error: { key: 'tvLanguageNotHere' } });
  });
});
