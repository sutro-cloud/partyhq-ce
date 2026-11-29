import { z } from 'zod';
import { TeamId } from './ids.ts';

/**
 * How a game is played and timed. Every kind records a checkpoint when a team finishes, and the
 * checkpoints decide the places. Add a kind here and the editor, remote, and screens pick it up.
 */
export const GAME_TYPES = ['countdown', 'stopwatch', 'guess', 'roundrobin', 'hotpotato', 'randomaction'] as const;
export const GameType = z.enum(GAME_TYPES);
export type GameType = z.infer<typeof GameType>;

/** What a game type looks like; its name and explanation are in each language's catalog (`gameTypes`). */
export const GAME_TYPE_INFO: Record<GameType, { emoji: string }> = {
  countdown: { emoji: '⏳' },
  stopwatch: { emoji: '⏱️' },
  guess: { emoji: '🗣️' },
  roundrobin: { emoji: '🤼' },
  hotpotato: { emoji: '🥔' },
  randomaction: { emoji: '🎲' },
};

/**
 * The elimination games, hot potato and random action: every team in the lineup at once, players
 * going out one by one, ranked by who lasts. No play mode or places rule to pick.
 */
export const isElimination = (type: GameType): boolean => type === 'hotpotato' || type === 'randomaction';

/**
 * The order of a round robin's matches: every pair of teams exactly once, with as few teams
 * playing two matches in a row as possible. For three teams that is A–B, B–C, A–C.
 */
export function roundRobinSchedule(teamIds: readonly TeamId[]): [TeamId, TeamId][] {
  const pairs: [number, number][] = [];
  for (let j = 1; j < teamIds.length; j++) for (let i = j - 1; i >= 0; i--) pairs.push([i, j]);
  const order: [number, number][] = [];
  const left = teamIds.map(() => teamIds.length - 1);
  while (pairs.length) {
    const last: readonly number[] = order.at(-1) ?? [];
    const before: readonly number[] = order.at(-2) ?? [];
    // Lower is better, compared in order: a team playing a third match in a row, a team playing
    // back to back, then teams with fewer matches left (so busy teams do not pile up at the end).
    const cost = ([i, j]: [number, number]) => [
      Number(last.includes(i) && before.includes(i)) + Number(last.includes(j) && before.includes(j)),
      Number(last.includes(i)) + Number(last.includes(j)),
      -(left[i]! + left[j]!),
    ];
    const better = (a: number[], b: number[]) => {
      const k = a.findIndex((x, n) => x !== b[n]);
      return k !== -1 && a[k]! < b[k]!;
    };
    // Pairs are pre-sorted, so ties keep a stable order.
    const best = pairs.reduce((bestAt, pair, at) => (better(cost(pair), cost(pairs[bestAt]!)) ? at : bestAt), 0);
    const [i, j] = pairs.splice(best, 1)[0]!;
    left[i]!--;
    left[j]!--;
    order.push([i, j]);
  }
  return order.map(([i, j]) => [teamIds[i]!, teamIds[j]!]);
}

/**
 * Places in a round robin: most match wins first; teams with the same number of wins are split by
 * their total winning time (faster wins are better). Teams that are still level share a place.
 * Each checkpoint is one match won, at the time it was won.
 */
export function ranksFromWins(wins: readonly Checkpoint[], teamIds: readonly TeamId[]): { teamId: TeamId; rank: number }[] {
  const rows = teamIds.map((teamId) => {
    const mine = wins.filter((w) => w.teamId === teamId);
    return { teamId, wins: mine.length, totalMs: mine.reduce((sum, w) => sum + w.atMs, 0) };
  });
  rows.sort((a, b) => b.wins - a.wins || a.totalMs - b.totalMs);
  return rows.map((row) => ({
    teamId: row.teamId,
    rank: rows.findIndex((other) => other.wins === row.wins && other.totalMs === row.totalMs) + 1,
  }));
}

/**
 * A team reaching its goal, in game time: pauses do not count, and the countdown before GO is not
 * included. In a round robin, each match a team wins is one checkpoint.
 */
export const Checkpoint = z.object({
  teamId: TeamId,
  atMs: z.number().min(0),
  /** In a round robin, which match (by its place in the schedule) this win was. */
  round: z.number().int().min(0).optional(),
});
export type Checkpoint = z.infer<typeof Checkpoint>;

/** Words and phrases for a Guess the word game, or a Random action game's actions and throw-off words. */
export const WORD_MAX = 80;
/** The most words or phrases a Guess the word game holds. */
export const GUESS_WORDS_MAX = 100;
/** The most actions a Random action game holds, and the most throw-off words. */
export const ACTIONS_MAX = 20;
/**
 * The longest list any game holds; each game type has its own, smaller or equal (`wordLimits`).
 * @alias
 */
export const WORD_POOL_MAX = GUESS_WORDS_MAX;
export const WordPool = z.array(z.string().trim().min(1).max(WORD_MAX)).max(WORD_POOL_MAX);

/** How long a game's word list and throw-off list can be. Types that use neither keep Guess the word's limit. */
export function wordLimits(type: GameType): { words: number; decoys: number } {
  return type === 'randomaction' ? { words: ACTIONS_MAX, decoys: ACTIONS_MAX } : { words: GUESS_WORDS_MAX, decoys: ACTIONS_MAX };
}

/**
 * Whether every team plays at once, or one team at a time with its own timer. Round robin ignores
 * it: its matches are always two teams at a time.
 */
export const PLAY_MODES = ['together', 'turns'] as const;
export const PlayMode = z.enum(PLAY_MODES);
export type PlayMode = z.infer<typeof PlayMode>;

/** Guess the word started out one team at a time; the others all at once. */
export const defaultPlayMode = (type: GameType): PlayMode => (type === 'guess' ? 'turns' : 'together');

/**
 * Whether the TV plays the game's animation. Only games on a shared clock do: a turn of Guess the word shows the word
 * instead, and round robin and elimination games have screens of their own.
 */
export const hasAnimation = (type: GameType, playMode: PlayMode): boolean =>
  type === 'countdown' || type === 'stopwatch' || (type === 'guess' && playMode === 'together');

/** Whether finishing first is good (a race) or bad (the first team out, say). */
export const CHECKPOINT_RANKINGS = ['first-wins', 'first-loses'] as const;
export const CheckpointRanking = z.enum(CHECKPOINT_RANKINGS);
export type CheckpointRanking = z.infer<typeof CheckpointRanking>;

/**
 * Places from checkpoints. Finishing order decides them; teams that finish at the same moment
 * share a place, and so do teams that never finished. With `first-wins` those come after
 * everyone who finished; with `first-loses` they come first, and the first to finish is last.
 * Null when nobody finished, so the host ranks the game by hand.
 */
export function ranksFromCheckpoints(
  checkpoints: readonly Checkpoint[],
  teamIds: readonly TeamId[],
  ranking: CheckpointRanking,
): { teamId: TeamId; rank: number }[] | null {
  const finished = checkpoints.filter((c) => teamIds.includes(c.teamId)).sort((a, b) => a.atMs - b.atMs);
  if (finished.length === 0) return null;
  const done = new Set(finished.map((c) => c.teamId));
  const unfinished = teamIds.filter((id) => !done.has(id));

  // Groups in place order; each group shares one place.
  const byTime: TeamId[][] = [];
  finished.forEach((c, i) => (i > 0 && c.atMs === finished[i - 1]!.atMs ? byTime.at(-1)!.push(c.teamId) : byTime.push([c.teamId])));
  const groups = ranking === 'first-wins' ? [...byTime, unfinished] : [unfinished, ...byTime.reverse()];

  const ranks: { teamId: TeamId; rank: number }[] = [];
  for (const group of groups) {
    const rank = ranks.length + 1;
    for (const teamId of group) ranks.push({ teamId, rank });
  }
  return ranks;
}

/** The places the checkpoints suggest for a game, or null when there is nothing to go on. */
export function suggestedRanks(game: { type: GameType; ranking: CheckpointRanking }, checkpoints: readonly Checkpoint[], teamIds: readonly TeamId[]) {
  if (game.type === 'roundrobin') return checkpoints.length ? ranksFromWins(checkpoints, teamIds) : null;
  // In an elimination game a team that is out is a checkpoint; the last team standing has none and goes first.
  return ranksFromCheckpoints(checkpoints, teamIds, isElimination(game.type) ? 'first-loses' : game.ranking);
}
