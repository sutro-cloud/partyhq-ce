import { z } from 'zod';
import { Checkpoint, roundRobinSchedule, type GameType, type PlayMode } from './gameTypes.ts';
import { GameId, PlayerId, TeamId } from './ids.ts';

export const COUNTDOWN_MS = 3000;

/**
 * How the host wants the overview video on the main screen. Play and fullscreen are state, so a
 * reloaded TV comes back the same. A seek is relative to wherever the TV's player is, so it is an
 * event: each new `id` is applied once.
 */
export const VideoControl = z.object({
  playing: z.boolean(),
  fullscreen: z.boolean(),
  seek: z.object({ id: z.number().int(), bySec: z.number() }).nullable(),
});
export type VideoControl = z.infer<typeof VideoControl>;
export const INITIAL_VIDEO_CONTROL: VideoControl = { playing: false, fullscreen: false, seek: null };

/** A turn's stopwatch: waiting for the word, running until `endsAt`, or paused with time left. */
export const TurnTimer = z.discriminatedUnion('state', [
  z.object({ state: z.literal('idle') }),
  z.object({ state: z.literal('running'), endsAt: z.number() }),
  z.object({ state: z.literal('paused'), remainingMs: z.number() }),
]);
export type TurnTimer = z.infer<typeof TurnTimer>;

/**
 * What every screen is showing, owned by the server. Timers are absolute server
 * timestamps so a phone that joins late, or a server restart, lands on the same
 * second as the TV without any server-side ticking.
 */
/** Who is out of an elimination game, and in which round. */
const Outs = z.array(z.object({ playerId: PlayerId, round: z.number().int().min(0) }));

export const LiveState = z.discriminatedUnion('phase', [
  z.object({ phase: z.literal('lobby') }),
  z.object({ phase: z.literal('overview'), gameId: GameId, video: VideoControl.default(INITIAL_VIDEO_CONTROL) }),
  z.object({
    phase: z.literal('playing'),
    gameId: GameId,
    goAt: z.number(),
    endsAt: z.number(),
    durationMs: z.number(),
    checkpoints: z.array(Checkpoint).default([]),
    /** Guess the word with every team at once: the one word everybody is guessing, and the words used so far. */
    word: z.string().nullable().default(null),
    used: z.array(z.string()).default([]),
  }),
  z.object({
    phase: z.literal('paused'),
    gameId: GameId,
    remainingMs: z.number(),
    durationMs: z.number(),
    checkpoints: z.array(Checkpoint).default([]),
    word: z.string().nullable().default(null),
    used: z.array(z.string()).default([]),
  }),
  /**
   * A game played in rounds, each with its own stopwatch. Guess the word: one team per round; the
   * host draws a word, which starts the clock, and a guess stamps the team's checkpoint. Round
   * robin: two teams per round (a match); the host starts it, and the winner gets a checkpoint.
   */
  z.object({
    phase: z.literal('turn'),
    gameId: GameId,
    /** Who plays each round, in order, and which round is on. */
    rounds: z.array(z.array(TeamId).min(1)),
    index: z.number().int().min(0),
    /** The word on the TV, or null until the host draws one for this team. */
    word: z.string().nullable(),
    /** Every word drawn this game, so none comes up twice. */
    used: z.array(z.string()),
    timer: TurnTimer,
    durationMs: z.number(),
    checkpoints: z.array(Checkpoint),
  }),
  /**
   * Hot potato. The song plays from `resumedAt` until `stopsAt`, a random moment the host can bring
   * forward; once it passes, the music has stopped and the host marks who is out. `playedMs` is the
   * music before this stretch, and `round` counts the stretches.
   */
  z.object({
    phase: z.literal('potato'),
    gameId: GameId,
    round: z.number().int().min(0),
    playedMs: z.number(),
    resumedAt: z.number(),
    stopsAt: z.number(),
    maxStretchMs: z.number(),
    outs: Outs,
    /** A team's checkpoint is the music played when its last player went out. */
    checkpoints: z.array(Checkpoint),
  }),
  /**
   * Random action. Each `showAction` puts a random action from the game's list on the TV and starts
   * a new round; the host marks players out at any time.
   */
  z.object({
    phase: z.literal('action'),
    gameId: GameId,
    /** How many actions have been shown. */
    round: z.number().int().min(0),
    /** The action on the TV, or null before the first. */
    action: z.string().nullable(),
    /** Whether that action is a throw-off word. Only the remote shows it; the TV must not give it away. */
    decoy: z.boolean().default(false),
    startedAt: z.number(),
    outs: Outs,
    /** A team's checkpoint is the time since the start when its last player went out. */
    checkpoints: z.array(Checkpoint),
  }),
  /** Checkpoints carry over so the remote can suggest the places. */
  z.object({ phase: z.literal('results'), gameId: GameId, checkpoints: z.array(Checkpoint).default([]) }),
  z.object({ phase: z.literal('podium') }),
  /** The TV walks guests through the app on a phone, on a loop, until the host moves on. */
  z.object({ phase: z.literal('tour') }),
]);
export type LiveState = z.infer<typeof LiveState>;
export type LivePhase = LiveState['phase'];

/** A game has started and not yet reached its results: the TV belongs to the game. */
export const gameUnderway = (state: LiveState): state is Extract<LiveState, { phase: 'playing' | 'paused' | 'turn' | 'potato' | 'action' }> =>
  state.phase === 'playing' || state.phase === 'paused' || state.phase === 'turn' || state.phase === 'potato' || state.phase === 'action';

export const LiveCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('lobby') }),
  z.object({ type: z.literal('overview'), gameId: GameId }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('resume') }),
  z.object({ type: z.literal('finish') }),
  z.object({ type: z.literal('podium') }),
  z.object({ type: z.literal('tour') }),
  /** Guess the word: show a word from the pool and start the team's stopwatch. */
  z.object({ type: z.literal('draw') }),
  /** Guess the word: swap the word on screen for a new one; the stopwatch keeps running. */
  z.object({ type: z.literal('redraw') }),
  /** Guess the word: the team guessed it, so stamp its time and pass the turn on. */
  z.object({ type: z.literal('guessed') }),
  /** Pass the round on without a time (they ran out of time, gave up, or the match was a draw). */
  z.object({ type: z.literal('nextTurn') }),
  /** Start the current round's clock: a round robin match, or a team's turn in a countdown or stopwatch game. */
  z.object({ type: z.literal('startRound') }),
  /** This team won the current match, or finished its turn, now. */
  z.object({ type: z.literal('won'), teamId: TeamId }),
  /** A team finished, now. Once every team in the lineup has, the game moves to results. */
  z.object({ type: z.literal('checkpoint'), teamId: TeamId }),
  z.object({ type: z.literal('uncheckpoint'), teamId: TeamId }),
  /** Random action: put a random action from the list on the TV. */
  z.object({ type: z.literal('showAction') }),
  /** Random action: put a random throw-off word on the TV, to catch players who move too soon. */
  z.object({ type: z.literal('showDecoy') }),
  /** An elimination game: this player is out, or (in the same round) back in. Hot potato waits for the music to stop. */
  z.object({ type: z.literal('out'), playerId: PlayerId }),
  z.object({ type: z.literal('backIn'), playerId: PlayerId }),
  z.object({
    type: z.literal('video'),
    playing: z.boolean().optional(),
    fullscreen: z.boolean().optional(),
    seekBySec: z.number().int().min(-600).max(600).optional(),
  }),
]);
export type LiveCommand = z.infer<typeof LiveCommand>;

export const LiveSnapshot = z.object({ state: LiveState, serverNow: z.number() });
export type LiveSnapshot = z.infer<typeof LiveSnapshot>;

export const INITIAL_LIVE_STATE: LiveState = { phase: 'lobby' };

/** What the reducer needs to know about a game. */
export type LiveGame = {
  type: GameType;
  playMode: PlayMode;
  /** Full play time, or for Guess the word, each team's time. */
  durationMs: number;
  /** The teams playing it (its lineup), who can reach a checkpoint, in playing order. */
  teamIds: TeamId[];
  /** The word pool for Guess the word, or the actions for random action. */
  words: string[];
  /** Random action's throw-off words. */
  decoys: string[];
  /** Each playing team's players, for the elimination games. */
  rosters: Roster[];
  /** Whether the game has a song; hot potato needs one. */
  hasMusic: boolean;
};

export type Roster = { teamId: TeamId; playerIds: PlayerId[] };

export type LiveEnv = {
  now: number;
  /** The game, or null when it no longer exists. */
  game: (gameId: GameId) => LiveGame | null;
  /** In [0, 1); words are drawn with it, so tests can make draws predictable. */
  random: () => number;
};

export type LiveResult = { ok: true; state: LiveState } | { ok: false; error: string };

type Handlers = {
  [T in LiveCommand['type']]: (state: LiveState, command: Extract<LiveCommand, { type: T }>, env: LiveEnv) => LiveResult;
};

const ok = (state: LiveState): LiveResult => ({ ok: true, state });
const fail = (error: string): LiveResult => ({ ok: false, error });

type Carried = { checkpoints: Checkpoint[]; word: string | null; used: string[] };

function startPlaying(gameId: GameId, durationMs: number, remainingMs: number, now: number, carried: Carried): LiveState {
  const goAt = now + COUNTDOWN_MS;
  return { phase: 'playing', gameId, goAt, endsAt: goAt + remainingMs, durationMs, ...carried };
}

const FRESH: Carried = { checkpoints: [], word: null, used: [] };

type Running = Extract<LiveState, { phase: 'playing' | 'paused' }>;
type Turn = Extract<LiveState, { phase: 'turn' }>;
const isRunning = (state: LiveState): state is Running => state.phase === 'playing' || state.phase === 'paused';

/** A word nobody has seen this game (nor the one on screen), or null when the pool is used up. */
function drawWord(state: { gameId: GameId; word: string | null; used: string[] }, env: LiveEnv): string | null {
  const seen = new Set([...state.used, ...(state.word ? [state.word] : [])]);
  const fresh = (env.game(state.gameId)?.words ?? []).filter((word) => !seen.has(word));
  return fresh.length ? fresh[Math.floor(env.random() * fresh.length)]! : null;
}
const NO_WORDS = 'Every word in the pool has been used. Add more words to the game.';

/** The next round, waiting for its word or its start; after the last one, the results. */
function nextTurn(state: Turn, checkpoints: Turn['checkpoints']): LiveState {
  if (state.index + 1 >= state.rounds.length) return { phase: 'results', gameId: state.gameId, checkpoints };
  return { ...state, index: state.index + 1, word: null, timer: { state: 'idle' }, checkpoints };
}

type Potato = Extract<LiveState, { phase: 'potato' }>;
type Elimination = Extract<LiveState, { phase: 'potato' | 'action' }>;
const isElimination = (state: LiveState): state is Elimination => state.phase === 'potato' || state.phase === 'action';

const EMPTY_LIST = { words: 'Add some actions to this game first.', decoys: 'Add some throw-off words to this game first.' };

/**
 * A new round of random action with a word from one list: the actions, or the throw-off words.
 * Any word, every time, so the same one can come up twice in a row.
 */
function showFrom(list: 'words' | 'decoys', state: LiveState, env: LiveEnv): LiveResult {
  if (state.phase !== 'action') return fail('Actions are shown in random action.');
  const game = env.game(state.gameId);
  const pool = game?.[list] ?? [];
  if (!game || pool.length === 0) return fail(EMPTY_LIST[list]);
  if (teamsLeft(state.outs, game.rosters).length <= 1) return fail(ONE_LEFT);
  return ok({ ...state, round: state.round + 1, action: pool[Math.floor(env.random() * pool.length)]!, decoy: list === 'decoys' });
}
const ONE_LEFT = 'Only one team is left. See the results.';

/** A stretch of music lasts between a third of the most and the most, and never under three seconds. */
function stretchMs(maxMs: number, env: LiveEnv): number {
  const min = Math.min(maxMs, Math.max(3000, maxMs / 3));
  return Math.round(min + env.random() * (maxMs - min));
}

/** The teams that still have a player in. */
export function teamsLeft(outs: Elimination['outs'], rosters: readonly Roster[]): TeamId[] {
  const out = new Set(outs.map((o) => o.playerId));
  return rosters.filter((r) => r.playerIds.some((id) => !out.has(id))).map((r) => r.teamId);
}

/**
 * Marks or unmarks a player. A team whose last player just went out gets a checkpoint now; one that
 * got a player back loses it (only this round's outs can be undone, so earlier ones are settled).
 */
function withOuts(state: Elimination, outs: Elimination['outs'], rosters: readonly Roster[], env: LiveEnv): LiveState {
  const left = new Set(teamsLeft(outs, rosters));
  const kept = state.checkpoints.filter((c) => !left.has(c.teamId));
  // Hot potato stamps the music played by this stop; random action, the time since the start.
  const atMs = state.phase === 'potato' ? state.playedMs + (state.stopsAt - state.resumedAt) : env.now - state.startedAt;
  const fresh = rosters
    .filter((r) => r.playerIds.length > 0 && !left.has(r.teamId) && !kept.some((c) => c.teamId === r.teamId))
    .map((r) => ({ teamId: r.teamId, atMs, round: state.round }));
  return { ...state, outs, checkpoints: [...kept, ...fresh] };
}

const NOT_ELIMINATION = 'Players go out in hot potato and random action.';

function eliminationRosters(state: Elimination, playerId: PlayerId, env: LiveEnv): Roster[] | string {
  if (state.phase === 'potato' && env.now < state.stopsAt) return 'Wait for the music to stop.';
  const rosters = env.game(state.gameId)?.rosters ?? [];
  return rosters.some((r) => r.playerIds.includes(playerId)) ? rosters : "That player isn't in this game.";
}

const enoughTeams = (game: LiveGame) => game.rosters.filter((r) => r.playerIds.length > 0).length >= 2;

const handlers: Handlers = {
  lobby: () => ok({ phase: 'lobby' }),
  podium: () => ok({ phase: 'podium' }),
  tour: () => ok({ phase: 'tour' }),
  overview: (_state, { gameId }, env) =>
    env.game(gameId) === null ? fail('That game no longer exists.') : ok({ phase: 'overview', gameId, video: INITIAL_VIDEO_CONTROL }),
  start: (state, _command, env) => {
    if (state.phase === 'lobby' || state.phase === 'podium' || state.phase === 'tour') return fail('Pick a game first.');
    const game = env.game(state.gameId);
    if (game === null) return fail('That game no longer exists.');
    if (game.type === 'guess' && game.words.length === 0) return fail('Add some words to this game first.');
    if (game.type === 'hotpotato') {
      if (!game.hasMusic) return fail('Hot potato needs a song: give the game one, or set a default song in Settings.');
      if (!enoughTeams(game)) return fail('Hot potato needs at least two teams with players.');
      const maxStretchMs = game.durationMs;
      return ok({ phase: 'potato', gameId: state.gameId, round: 0, playedMs: 0, resumedAt: env.now, stopsAt: env.now + stretchMs(maxStretchMs, env), maxStretchMs, outs: [], checkpoints: [] });
    }
    if (game.type === 'randomaction') {
      if (game.words.length === 0) return fail('Add some actions to this game first.');
      if (!enoughTeams(game)) return fail('Random action needs at least two teams with players.');
      return ok({ phase: 'action', gameId: state.gameId, round: 0, action: null, decoy: false, startedAt: env.now, outs: [], checkpoints: [] });
    }
    let rounds: TeamId[][];
    if (game.type === 'roundrobin') {
      if (game.teamIds.length < 2) return fail('A round robin needs at least two teams playing.');
      rounds = roundRobinSchedule(game.teamIds);
    } else if (game.playMode === 'turns') {
      if (game.teamIds.length === 0) return fail('No teams are playing this game.');
      rounds = game.teamIds.map((teamId) => [teamId]);
    } else {
      // Every team at once; a Guess the word game puts one word in front of everybody.
      const word = game.type === 'guess' ? drawWord({ gameId: state.gameId, word: null, used: [] }, env) : null;
      return ok(startPlaying(state.gameId, game.durationMs, game.durationMs, env.now, { checkpoints: [], word, used: word ? [word] : [] }));
    }
    return ok({ phase: 'turn', gameId: state.gameId, rounds, index: 0, word: null, used: [], timer: { state: 'idle' }, durationMs: game.durationMs, checkpoints: [] });
  },
  pause: (state, _command, env) => {
    // Hot potato: the host stops the music now, rather than waiting for the random moment.
    if (state.phase === 'potato') return env.now < state.stopsAt ? ok({ ...state, stopsAt: env.now }) : fail('The music has already stopped.');
    if (state.phase === 'turn') {
      if (state.timer.state !== 'running') return fail('Nothing is running.');
      const remainingMs = state.timer.endsAt - env.now;
      if (remainingMs <= 0) return fail("Time's already up.");
      return ok({ ...state, timer: { state: 'paused', remainingMs } });
    }
    if (state.phase !== 'playing') return fail('Nothing is running.');
    const remainingMs = state.endsAt - Math.max(env.now, state.goAt);
    if (remainingMs <= 0) return fail("Time's already up.");
    return ok({ phase: 'paused', gameId: state.gameId, remainingMs, durationMs: state.durationMs, checkpoints: state.checkpoints, word: state.word, used: state.used });
  },
  resume: (state, _command, env) => {
    if (state.phase === 'potato') {
      if (env.now < state.stopsAt) return fail('The music is still playing.');
      if (teamsLeft(state.outs, env.game(state.gameId)?.rosters ?? []).length <= 1) return fail(ONE_LEFT);
      const playedMs = state.playedMs + (state.stopsAt - state.resumedAt);
      return ok({ ...state, round: state.round + 1, playedMs, resumedAt: env.now, stopsAt: env.now + stretchMs(state.maxStretchMs, env) });
    }
    if (state.phase === 'turn' && state.timer.state === 'paused') return ok({ ...state, timer: { state: 'running', endsAt: env.now + state.timer.remainingMs } });
    if (state.phase !== 'paused') return fail('Nothing is paused.');
    return ok(startPlaying(state.gameId, state.durationMs, state.remainingMs, env.now, { checkpoints: state.checkpoints, word: state.word, used: state.used }));
  },
  video: (state, { playing, fullscreen, seekBySec }) => {
    if (state.phase !== 'overview') return fail('The video only plays on the game overview.');
    const { video } = state;
    const seek = seekBySec ? { id: (video.seek?.id ?? 0) + 1, bySec: seekBySec } : video.seek;
    return ok({ ...state, video: { playing: playing ?? video.playing, fullscreen: fullscreen ?? video.fullscreen, seek } });
  },
  finish: (state) => {
    if (!isRunning(state) && state.phase !== 'turn' && !isElimination(state)) return fail('Nothing is running.');
    return ok({ phase: 'results', gameId: state.gameId, checkpoints: state.checkpoints });
  },
  draw: (state, _command, env) => {
    if (state.phase !== 'turn' || env.game(state.gameId)?.type !== 'guess') return fail('Draw words in a Guess the word game.');
    if (state.timer.state !== 'idle') return fail('This team already has a word.');
    const word = drawWord(state, env);
    if (!word) return fail(NO_WORDS);
    return ok({ ...state, word, used: [...state.used, word], timer: { state: 'running', endsAt: env.now + state.durationMs } });
  },
  redraw: (state, _command, env) => {
    if (isRunning(state) && state.word !== null) {
      if (liveClock(state, env.now).stage === 'timeup') return fail("Time's up.");
      const word = drawWord(state, env);
      return word ? ok({ ...state, word, used: [...state.used, word] }) : fail(NO_WORDS);
    }
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail('Draw a word first.');
    if (turnClock(state, env.now).stage === 'timeup') return fail("This team's time is up.");
    const word = drawWord(state, env);
    if (!word) return fail(NO_WORDS);
    return ok({ ...state, word, used: [...state.used, word] });
  },
  guessed: (state, _command, env) => {
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail('Draw a word first.');
    const clock = turnClock(state, env.now);
    if (clock.stage === 'timeup') return fail("This team's time is up.");
    const atMs = clock.stage === 'draw' ? 0 : clock.elapsedMs;
    return ok(nextTurn(state, [...state.checkpoints, { teamId: state.rounds[state.index]![0]!, atMs }]));
  },
  startRound: (state, _command, env) => {
    if (state.phase !== 'turn') return fail('Nothing is waiting to start.');
    if (env.game(state.gameId)?.type === 'guess') return fail('Draw a word to start the turn.');
    if (state.timer.state !== 'idle') return fail('This round has already started.');
    return ok({ ...state, timer: { state: 'running', endsAt: env.now + state.durationMs } });
  },
  won: (state, { teamId }, env) => {
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail('Start the round first.');
    if (!state.rounds[state.index]!.includes(teamId)) return fail("That team isn't playing this round.");
    const clock = turnClock(state, env.now);
    const atMs = clock.stage === 'timeup' ? clock.durationMs : clock.stage === 'draw' ? 0 : clock.elapsedMs;
    return ok(nextTurn(state, [...state.checkpoints, { teamId, atMs, round: state.index }]));
  },
  nextTurn: (state) => {
    if (state.phase !== 'turn') return fail('Only Guess the word games take turns.');
    return ok(nextTurn(state, state.checkpoints));
  },
  checkpoint: (state, { teamId }, env) => {
    if (!isRunning(state)) return fail('Nothing is running.');
    const clock = liveClock(state, env.now);
    if (clock.stage === 'countdown') return fail('Wait for GO.');
    const teams = env.game(state.gameId)?.teamIds ?? [];
    if (!teams.includes(teamId)) return fail("That team isn't playing this game.");
    if (state.checkpoints.some((c) => c.teamId === teamId)) return ok(state);
    const atMs = clock.stage === 'timeup' ? clock.durationMs : clock.elapsedMs;
    const checkpoints = [...state.checkpoints, { teamId, atMs }];
    const everyone = teams.every((id) => checkpoints.some((c) => c.teamId === id));
    return ok(everyone ? { phase: 'results', gameId: state.gameId, checkpoints } : { ...state, checkpoints });
  },
  showAction: (state, _command, env) => showFrom('words', state, env),
  showDecoy: (state, _command, env) => showFrom('decoys', state, env),
  out: (state, { playerId }, env) => {
    if (!isElimination(state)) return fail(NOT_ELIMINATION);
    const rosters = eliminationRosters(state, playerId, env);
    if (typeof rosters === 'string') return fail(rosters);
    if (state.outs.some((o) => o.playerId === playerId)) return fail('That player is already out.');
    return ok(withOuts(state, [...state.outs, { playerId, round: state.round }], rosters, env));
  },
  backIn: (state, { playerId }, env) => {
    if (!isElimination(state)) return fail(NOT_ELIMINATION);
    const rosters = eliminationRosters(state, playerId, env);
    if (typeof rosters === 'string') return fail(rosters);
    const out = state.outs.find((o) => o.playerId === playerId);
    if (!out) return fail("That player isn't out.");
    if (out.round !== state.round) return fail('They went out in an earlier round.');
    return ok(withOuts(state, state.outs.filter((o) => o !== out), rosters, env));
  },
  uncheckpoint: (state, { teamId }) => {
    if (!isRunning(state)) return fail('Nothing is running.');
    return ok({ ...state, checkpoints: state.checkpoints.filter((c) => c.teamId !== teamId) });
  },
};

export function applyLiveCommand(state: LiveState, command: LiveCommand, env: LiveEnv): LiveResult {
  const handler = handlers[command.type] as (s: LiveState, c: LiveCommand, e: LiveEnv) => LiveResult;
  return handler(state, command, env);
}

export type LiveClock =
  | { stage: 'countdown'; count: number; untilGoMs: number; durationMs: number }
  | { stage: 'running'; elapsedMs: number; remainingMs: number; durationMs: number; progress: number }
  | { stage: 'paused'; elapsedMs: number; remainingMs: number; durationMs: number; progress: number }
  | { stage: 'timeup'; durationMs: number };

/** Derives what the countdown/timer shows at `serverNow`. Pure, so every screen agrees. */
export function liveClock(
  state: Extract<LiveState, { phase: 'playing' | 'paused' }>,
  serverNow: number,
): LiveClock {
  const { durationMs } = state;
  if (state.phase === 'paused') {
    const elapsedMs = durationMs - state.remainingMs;
    return { stage: 'paused', elapsedMs, remainingMs: state.remainingMs, durationMs, progress: elapsedMs / durationMs };
  }
  if (serverNow < state.goAt) {
    const untilGoMs = state.goAt - serverNow;
    return { stage: 'countdown', count: Math.ceil(untilGoMs / 1000), untilGoMs, durationMs };
  }
  if (serverNow >= state.endsAt) return { stage: 'timeup', durationMs };
  const remainingMs = state.endsAt - serverNow;
  const elapsedMs = durationMs - remainingMs;
  return { stage: 'running', elapsedMs, remainingMs, durationMs, progress: elapsedMs / durationMs };
}

export type TurnClock =
  | { stage: 'draw'; durationMs: number }
  | { stage: 'running' | 'paused'; elapsedMs: number; remainingMs: number; durationMs: number; progress: number }
  | { stage: 'timeup'; durationMs: number };

/** What a Guess the word turn's stopwatch shows at `serverNow`. Pure, like `liveClock`. */
export function turnClock(state: Turn, serverNow: number): TurnClock {
  const { durationMs, timer } = state;
  if (timer.state === 'idle') return { stage: 'draw', durationMs };
  const remainingMs = timer.state === 'paused' ? timer.remainingMs : timer.endsAt - serverNow;
  if (remainingMs <= 0) return { stage: 'timeup', durationMs };
  const elapsedMs = durationMs - remainingMs;
  return { stage: timer.state === 'paused' ? 'paused' : 'running', elapsedMs, remainingMs, durationMs, progress: elapsedMs / durationMs };
}

/** Hot potato's music: playing, or stopped for the host to mark who is out, and how much has played. */
export type PotatoClock = { stage: 'music' | 'stopped'; playedMs: number };

export function potatoClock(state: Potato, serverNow: number): PotatoClock {
  const now = Math.min(serverNow, state.stopsAt);
  return { stage: serverNow < state.stopsAt ? 'music' : 'stopped', playedMs: state.playedMs + Math.max(0, now - state.resumedAt) };
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
