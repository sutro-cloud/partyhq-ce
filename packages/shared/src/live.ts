import { z } from 'zod';
import { Checkpoint, roundRobinSchedule, type GameType, type PlayMode } from './gameTypes.ts';
import { GameId, PlayerId, TeamId, TiebreakId } from './ids.ts';
import { Language } from './i18n/languages.ts';
import { msg, type Msg } from './i18n/messages.ts';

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

/** Set while the game is played as a tiebreaker: only the tiebreaker's players play, and its places settle a tie instead of scoring. */
const OnTiebreak = TiebreakId.nullable().default(null);

/**
 * A language the host picked for the TV on this screen only, for guests who speak another one. A screen built anew
 * leaves it out, so moving to another screen always brings the TV back to the room's language.
 */
const ScreenLanguage = Language.nullable().optional();

export const LiveState = z.discriminatedUnion('phase', [
  z.object({ phase: z.literal('lobby'), language: ScreenLanguage }),
  z.object({
    phase: z.literal('overview'),
    gameId: GameId,
    tiebreak: OnTiebreak,
    video: VideoControl.default(INITIAL_VIDEO_CONTROL),
    language: ScreenLanguage,
  }),
  z.object({
    phase: z.literal('playing'),
    gameId: GameId,
    tiebreak: OnTiebreak,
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
    tiebreak: OnTiebreak,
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
    tiebreak: OnTiebreak,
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
    tiebreak: OnTiebreak,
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
    tiebreak: OnTiebreak,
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
  z.object({ phase: z.literal('results'), gameId: GameId, tiebreak: OnTiebreak, checkpoints: z.array(Checkpoint).default([]) }),
  z.object({ phase: z.literal('podium') }),
  /** The TV walks guests through the app on a phone, on a loop, until the host moves on. */
  z.object({ phase: z.literal('tour'), language: ScreenLanguage }),
]);
export type LiveState = z.infer<typeof LiveState>;
export type LivePhase = LiveState['phase'];

/** A game has started and not yet reached its results: the TV belongs to the game. */
export const gameUnderway = (state: LiveState): state is Extract<LiveState, { phase: 'playing' | 'paused' | 'turn' | 'potato' | 'action' }> =>
  state.phase === 'playing' || state.phase === 'paused' || state.phase === 'turn' || state.phase === 'potato' || state.phase === 'action';

/** From a game's detail screen to its results, the TV is the game's: people are reading the rules or playing, and nothing else takes it over. */
export const gameOnTv = (state: LiveState): boolean => state.phase === 'overview' || gameUnderway(state);

export const LiveCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('lobby') }),
  /** With `tiebreak`, the game is played to settle that tie; the server sets it when the host starts one. */
  z.object({ type: z.literal('overview'), gameId: GameId, tiebreak: TiebreakId.nullable().optional() }),
  z.object({ type: z.literal('start') }),
  z.object({ type: z.literal('pause') }),
  z.object({ type: z.literal('resume') }),
  z.object({ type: z.literal('finish') }),
  z.object({ type: z.literal('podium') }),
  z.object({ type: z.literal('tour') }),
  /** The lobby, a game's details, or the tour: show this screen in another language; null goes back to the room's. */
  z.object({ type: z.literal('tvLanguage'), language: Language.nullable() }),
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

/** Which game is on, and whether it is played as a tiebreaker. Every game phase carries both. */
export type OnGame = { gameId: GameId; tiebreak: TiebreakId | null };
const onGame = ({ gameId, tiebreak }: OnGame): OnGame => ({ gameId, tiebreak });

export type LiveEnv = {
  now: number;
  /** The game as played, a tiebreaker's lineup included, or null when the game (or the tiebreaker) no longer exists. */
  game: (on: OnGame) => LiveGame | null;
  /** In [0, 1); words are drawn with it, so tests can make draws predictable. */
  random: () => number;
};

export type LiveResult = { ok: true; state: LiveState } | { ok: false; error: Msg };

type Handlers = {
  [T in LiveCommand['type']]: (state: LiveState, command: Extract<LiveCommand, { type: T }>, env: LiveEnv) => LiveResult;
};

const ok = (state: LiveState): LiveResult => ({ ok: true, state });
const fail = (error: Msg): LiveResult => ({ ok: false, error });

type Carried = { checkpoints: Checkpoint[]; word: string | null; used: string[] };

function startPlaying(on: OnGame, durationMs: number, remainingMs: number, now: number, carried: Carried): LiveState {
  const goAt = now + COUNTDOWN_MS;
  return { phase: 'playing', ...onGame(on), goAt, endsAt: goAt + remainingMs, durationMs, ...carried };
}

const FRESH: Carried = { checkpoints: [], word: null, used: [] };

type Running = Extract<LiveState, { phase: 'playing' | 'paused' }>;
type Turn = Extract<LiveState, { phase: 'turn' }>;
const isRunning = (state: LiveState): state is Running => state.phase === 'playing' || state.phase === 'paused';

/** A word nobody has seen this game (nor the one on screen), or null when the pool is used up. */
function drawWord(state: OnGame & { word: string | null; used: string[] }, env: LiveEnv): string | null {
  const seen = new Set([...state.used, ...(state.word ? [state.word] : [])]);
  const fresh = (env.game(state)?.words ?? []).filter((word) => !seen.has(word));
  return fresh.length ? fresh[Math.floor(env.random() * fresh.length)]! : null;
}
const NO_WORDS = msg('noWordsLeft');

/** The next round, waiting for its word or its start; after the last one, the results. */
function nextTurn(state: Turn, checkpoints: Turn['checkpoints']): LiveState {
  if (state.index + 1 >= state.rounds.length) return { phase: 'results', ...onGame(state), checkpoints };
  return { ...state, index: state.index + 1, word: null, timer: { state: 'idle' }, checkpoints };
}

type Potato = Extract<LiveState, { phase: 'potato' }>;
type Elimination = Extract<LiveState, { phase: 'potato' | 'action' }>;
const isElimination = (state: LiveState): state is Elimination => state.phase === 'potato' || state.phase === 'action';

const EMPTY_LIST = { words: msg('addActionsFirst'), decoys: msg('addThrowOffWordsFirst') };

/**
 * A new round of random action with a word from one list: the actions, or the throw-off words.
 * Any word, every time, so the same one can come up twice in a row.
 */
function showFrom(list: 'words' | 'decoys', state: LiveState, env: LiveEnv): LiveResult {
  if (state.phase !== 'action') return fail(msg('actionsShownInRandomAction'));
  const game = env.game(state);
  const pool = game?.[list] ?? [];
  if (!game || pool.length === 0) return fail(EMPTY_LIST[list]);
  if (teamsLeft(state.outs, game.rosters).length <= 1) return fail(ONE_LEFT);
  return ok({ ...state, round: state.round + 1, action: pool[Math.floor(env.random() * pool.length)]!, decoy: list === 'decoys' });
}
const ONE_LEFT = msg('oneTeamLeft');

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

const NOT_ELIMINATION = msg('eliminationOnly');

function eliminationRosters(state: Elimination, playerId: PlayerId, env: LiveEnv): Roster[] | Msg {
  if (state.phase === 'potato' && env.now < state.stopsAt) return msg('waitForMusicStop');
  const rosters = env.game(state)?.rosters ?? [];
  return rosters.some((r) => r.playerIds.includes(playerId)) ? rosters : msg('playerNotInGame');
}

const enoughTeams = (game: LiveGame) => game.rosters.filter((r) => r.playerIds.length > 0).length >= 2;

const handlers: Handlers = {
  lobby: () => ok({ phase: 'lobby' }),
  podium: () => ok({ phase: 'podium' }),
  tour: () => ok({ phase: 'tour' }),
  overview: (_state, { gameId, tiebreak = null }, env) =>
    env.game({ gameId, tiebreak }) === null ? fail(msg('gameGone')) : ok({ phase: 'overview', gameId, tiebreak, video: INITIAL_VIDEO_CONTROL }),
  start: (state, _command, env) => {
    if (state.phase === 'lobby' || state.phase === 'podium' || state.phase === 'tour') return fail(msg('pickGameFirst'));
    const game = env.game(state);
    if (game === null) return fail(msg('gameGone'));
    if (game.type === 'guess' && game.words.length === 0) return fail(msg('addWordsFirst'));
    if (game.type === 'hotpotato') {
      if (!game.hasMusic) return fail(msg('potatoNeedsSong'));
      if (!enoughTeams(game)) return fail(msg('potatoNeedsTeams'));
      const maxStretchMs = game.durationMs;
      return ok({
        phase: 'potato',
        ...onGame(state),
        round: 0,
        playedMs: 0,
        resumedAt: env.now,
        stopsAt: env.now + stretchMs(maxStretchMs, env),
        maxStretchMs,
        outs: [],
        checkpoints: [],
      });
    }
    if (game.type === 'randomaction') {
      if (game.words.length === 0) return fail(msg('addActionsFirst'));
      if (!enoughTeams(game)) return fail(msg('actionNeedsTeams'));
      return ok({ phase: 'action', ...onGame(state), round: 0, action: null, decoy: false, startedAt: env.now, outs: [], checkpoints: [] });
    }
    let rounds: TeamId[][];
    if (game.type === 'roundrobin') {
      if (game.teamIds.length < 2) return fail(msg('roundRobinNeedsTeams'));
      rounds = roundRobinSchedule(game.teamIds);
    } else if (game.playMode === 'turns') {
      if (game.teamIds.length === 0) return fail(msg('noTeamsPlaying'));
      rounds = game.teamIds.map((teamId) => [teamId]);
    } else {
      // Every team at once; a Guess the word game puts one word in front of everybody.
      const word = game.type === 'guess' ? drawWord({ ...onGame(state), word: null, used: [] }, env) : null;
      return ok(startPlaying(state, game.durationMs, game.durationMs, env.now, { checkpoints: [], word, used: word ? [word] : [] }));
    }
    return ok({
      phase: 'turn',
      ...onGame(state),
      rounds,
      index: 0,
      word: null,
      used: [],
      timer: { state: 'idle' },
      durationMs: game.durationMs,
      checkpoints: [],
    });
  },
  pause: (state, _command, env) => {
    // Hot potato: the host stops the music now, rather than waiting for the random moment.
    if (state.phase === 'potato') return env.now < state.stopsAt ? ok({ ...state, stopsAt: env.now }) : fail(msg('musicStopped'));
    if (state.phase === 'turn') {
      if (state.timer.state !== 'running') return fail(msg('nothingRunning'));
      const remainingMs = state.timer.endsAt - env.now;
      if (remainingMs <= 0) return fail(msg('timeAlreadyUp'));
      return ok({ ...state, timer: { state: 'paused', remainingMs } });
    }
    if (state.phase !== 'playing') return fail(msg('nothingRunning'));
    const remainingMs = state.endsAt - Math.max(env.now, state.goAt);
    if (remainingMs <= 0) return fail(msg('timeAlreadyUp'));
    return ok({
      phase: 'paused',
      ...onGame(state),
      remainingMs,
      durationMs: state.durationMs,
      checkpoints: state.checkpoints,
      word: state.word,
      used: state.used,
    });
  },
  resume: (state, _command, env) => {
    if (state.phase === 'potato') {
      if (env.now < state.stopsAt) return fail(msg('musicStillPlaying'));
      if (teamsLeft(state.outs, env.game(state)?.rosters ?? []).length <= 1) return fail(ONE_LEFT);
      const playedMs = state.playedMs + (state.stopsAt - state.resumedAt);
      return ok({ ...state, round: state.round + 1, playedMs, resumedAt: env.now, stopsAt: env.now + stretchMs(state.maxStretchMs, env) });
    }
    if (state.phase === 'turn' && state.timer.state === 'paused')
      return ok({ ...state, timer: { state: 'running', endsAt: env.now + state.timer.remainingMs } });
    if (state.phase !== 'paused') return fail(msg('nothingPaused'));
    return ok(startPlaying(state, state.durationMs, state.remainingMs, env.now, { checkpoints: state.checkpoints, word: state.word, used: state.used }));
  },
  tvLanguage: (state, { language }) => {
    if (state.phase !== 'lobby' && state.phase !== 'overview' && state.phase !== 'tour') return fail(msg('tvLanguageNotHere'));
    return ok({ ...state, language });
  },
  video: (state, { playing, fullscreen, seekBySec }) => {
    if (state.phase !== 'overview') return fail(msg('videoOnOverviewOnly'));
    const { video } = state;
    const seek = seekBySec ? { id: (video.seek?.id ?? 0) + 1, bySec: seekBySec } : video.seek;
    return ok({ ...state, video: { playing: playing ?? video.playing, fullscreen: fullscreen ?? video.fullscreen, seek } });
  },
  finish: (state) => {
    if (!isRunning(state) && state.phase !== 'turn' && !isElimination(state)) return fail(msg('nothingRunning'));
    return ok({ phase: 'results', ...onGame(state), checkpoints: state.checkpoints });
  },
  draw: (state, _command, env) => {
    if (state.phase !== 'turn' || env.game(state)?.type !== 'guess') return fail(msg('drawWordsInGuess'));
    if (state.timer.state !== 'idle') return fail(msg('teamHasWord'));
    const word = drawWord(state, env);
    if (!word) return fail(NO_WORDS);
    return ok({ ...state, word, used: [...state.used, word], timer: { state: 'running', endsAt: env.now + state.durationMs } });
  },
  redraw: (state, _command, env) => {
    if (isRunning(state) && state.word !== null) {
      if (liveClock(state, env.now).stage === 'timeup') return fail(msg('timeUp'));
      const word = drawWord(state, env);
      return word ? ok({ ...state, word, used: [...state.used, word] }) : fail(NO_WORDS);
    }
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail(msg('drawWordFirst'));
    if (turnClock(state, env.now).stage === 'timeup') return fail(msg('teamTimeUp'));
    const word = drawWord(state, env);
    if (!word) return fail(NO_WORDS);
    return ok({ ...state, word, used: [...state.used, word] });
  },
  guessed: (state, _command, env) => {
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail(msg('drawWordFirst'));
    const clock = turnClock(state, env.now);
    if (clock.stage === 'timeup') return fail(msg('teamTimeUp'));
    const atMs = clock.stage === 'draw' ? 0 : clock.elapsedMs;
    return ok(nextTurn(state, [...state.checkpoints, { teamId: state.rounds[state.index]![0]!, atMs }]));
  },
  startRound: (state, _command, env) => {
    if (state.phase !== 'turn') return fail(msg('nothingWaitingToStart'));
    if (env.game(state)?.type === 'guess') return fail(msg('drawWordToStart'));
    if (state.timer.state !== 'idle') return fail(msg('roundAlreadyStarted'));
    return ok({ ...state, timer: { state: 'running', endsAt: env.now + state.durationMs } });
  },
  won: (state, { teamId }, env) => {
    if (state.phase !== 'turn' || state.timer.state === 'idle') return fail(msg('startRoundFirst'));
    if (!state.rounds[state.index]!.includes(teamId)) return fail(msg('teamNotInRound'));
    const clock = turnClock(state, env.now);
    const atMs = clock.stage === 'timeup' ? clock.durationMs : clock.stage === 'draw' ? 0 : clock.elapsedMs;
    return ok(nextTurn(state, [...state.checkpoints, { teamId, atMs, round: state.index }]));
  },
  nextTurn: (state) => {
    if (state.phase !== 'turn') return fail(msg('onlyGuessTakesTurns'));
    return ok(nextTurn(state, state.checkpoints));
  },
  checkpoint: (state, { teamId }, env) => {
    if (!isRunning(state)) return fail(msg('nothingRunning'));
    const clock = liveClock(state, env.now);
    if (clock.stage === 'countdown') return fail(msg('waitForGo'));
    const teams = env.game(state)?.teamIds ?? [];
    if (!teams.includes(teamId)) return fail(msg('teamNotInGame'));
    if (state.checkpoints.some((c) => c.teamId === teamId)) return ok(state);
    const atMs = clock.stage === 'timeup' ? clock.durationMs : clock.elapsedMs;
    const checkpoints = [...state.checkpoints, { teamId, atMs }];
    const everyone = teams.every((id) => checkpoints.some((c) => c.teamId === id));
    return ok(everyone ? { phase: 'results', ...onGame(state), checkpoints } : { ...state, checkpoints });
  },
  showAction: (state, _command, env) => showFrom('words', state, env),
  showDecoy: (state, _command, env) => showFrom('decoys', state, env),
  out: (state, { playerId }, env) => {
    if (!isElimination(state)) return fail(NOT_ELIMINATION);
    const rosters = eliminationRosters(state, playerId, env);
    if (!Array.isArray(rosters)) return fail(rosters);
    if (state.outs.some((o) => o.playerId === playerId)) return fail(msg('playerAlreadyOut'));
    return ok(withOuts(state, [...state.outs, { playerId, round: state.round }], rosters, env));
  },
  backIn: (state, { playerId }, env) => {
    if (!isElimination(state)) return fail(NOT_ELIMINATION);
    const rosters = eliminationRosters(state, playerId, env);
    if (!Array.isArray(rosters)) return fail(rosters);
    const out = state.outs.find((o) => o.playerId === playerId);
    if (!out) return fail(msg('playerNotOut'));
    if (out.round !== state.round) return fail(msg('wentOutEarlier'));
    return ok(
      withOuts(
        state,
        state.outs.filter((o) => o !== out),
        rosters,
        env,
      ),
    );
  },
  uncheckpoint: (state, { teamId }) => {
    if (!isRunning(state)) return fail(msg('nothingRunning'));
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
export function liveClock(state: Extract<LiveState, { phase: 'playing' | 'paused' }>, serverNow: number): LiveClock {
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
