import { z } from 'zod';
import { TeamId } from './ids.ts';

/**
 * How a game is played and timed. Every kind records a checkpoint when a team finishes, and the
 * checkpoints decide the places. Add a kind here and the editor, remote, and screens pick it up.
 */
export const GAME_TYPES = ['countdown', 'stopwatch', 'guess', 'roundrobin', 'hotpotato', 'randomaction'] as const;
export const GameType = z.enum(GAME_TYPES);
export type GameType = z.infer<typeof GameType>;

export const GAME_TYPE_INFO: Record<GameType, { label: string; emoji: string; timeLabel: string; summary: string }> = {
  countdown: {
    label: 'Countdown',
    emoji: '⏳',
    timeLabel: 'Countdown length',
    summary: 'The timer counts down and the game ends at zero. Tap each team when it finishes.',
  },
  stopwatch: {
    label: 'Stopwatch',
    emoji: '⏱️',
    timeLabel: 'Time limit',
    summary: 'The timer counts up from zero and the game ends at the time limit. Tap each team when it finishes.',
  },
  guess: {
    label: 'Guess the word',
    emoji: '🗣️',
    timeLabel: 'Time per team',
    summary: 'Teams take turns. Draw a word for each team; it shows on the TV, and their stopwatch runs until they guess it or time runs out. The fastest guess wins.',
  },
  roundrobin: {
    label: 'Round robin',
    emoji: '🤼',
    timeLabel: 'Time per match',
    summary: 'Every team plays every other team, two at a time. Tap the winner of each match; the most wins takes 1st, and faster wins break ties.',
  },
  hotpotato: {
    label: 'Hot potato',
    emoji: '🥔',
    timeLabel: 'Music plays up to',
    summary:
      "Everybody plays. The song stops at a random moment, up to this long; tap whoever is out, then resume. A team is out when all its players are, and the last team standing takes 1st.",
  },
  randomaction: {
    label: 'Random action',
    emoji: '🎲',
    timeLabel: 'Time',
    summary:
      'Everybody plays. Tap Show action to put a random action from your list on the TV; the same one can come up again. Tap whoever is out; a team is out when all its players are, and the last team standing takes 1st.',
  },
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

/** Words and phrases for a Guess the word game. */
export const WORD_MAX = 80;
export const WORD_POOL_MAX = 500;
export const WordPool = z.array(z.string().trim().min(1).max(WORD_MAX)).max(WORD_POOL_MAX);

/**
 * Whether every team plays at once, or one team at a time with its own timer. Round robin ignores
 * it: its matches are always two teams at a time.
 */
export const PLAY_MODES = ['together', 'turns'] as const;
export const PlayMode = z.enum(PLAY_MODES);
export type PlayMode = z.infer<typeof PlayMode>;

export const PLAY_MODE_INFO: Record<PlayMode, { label: string; summary: string }> = {
  together: { label: 'All at once', summary: 'Every team plays at the same time against one clock.' },
  turns: { label: 'One at a time', summary: 'Teams take turns, each with its own clock. Start each turn from the remote.' },
};

/** Guess the word started out one team at a time; the others all at once. */
export const defaultPlayMode = (type: GameType): PlayMode => (type === 'guess' ? 'turns' : 'together');

/** Whether finishing first is good (a race) or bad (the first team out, say). */
export const CHECKPOINT_RANKINGS = ['first-wins', 'first-loses'] as const;
export const CheckpointRanking = z.enum(CHECKPOINT_RANKINGS);
export type CheckpointRanking = z.infer<typeof CheckpointRanking>;

export const CHECKPOINT_RANKING_INFO: Record<CheckpointRanking, { label: string; summary: string }> = {
  'first-wins': { label: 'First to finish wins', summary: 'The first team to finish is 1st, the next is 2nd, and so on.' },
  'first-loses': { label: 'First to finish loses', summary: 'The first team to finish (or drop out) is last; the teams still going at the end share 1st.' },
};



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
