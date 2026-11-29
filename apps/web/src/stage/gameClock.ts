import { isElimination, ranksFromCheckpoints, ranksFromWins, type Checkpoint, type Game, type LiveClock, type LiveState, type Team } from '@playgiving/shared';
import { lineup, type Show } from '../api/queries.ts';
import type { Catalog } from '../i18n/index.ts';

type Running = Extract<LiveState, { phase: 'playing' | 'paused' }>;

/**
 * What the big timer reads: the time left on a countdown game, the time so far on a stopwatch
 * game. During the 3, 2, 1 it shows where the clock will start (after a resume, mid-game).
 */
export function timerMs(game: Game, state: Running, clock: LiveClock): number {
  const remainingAtGo = state.phase === 'playing' ? state.endsAt - state.goAt : state.remainingMs;
  const remaining = clock.stage === 'countdown' ? remainingAtGo : clock.stage === 'timeup' ? 0 : clock.remainingMs;
  // Only a countdown counts down; a stopwatch, and a word everybody is guessing, count up.
  return game.type === 'countdown' ? remaining : clock.durationMs - remaining;
}

export type Finish = { team: Team; atMs: number; rank: number };

/** The lineup's teams, and the ones that reached their checkpoint, in finishing order with the place each would get. */
export function finishes(show: Show, game: Game, checkpoints: readonly Checkpoint[]): { teams: Team[]; finished: Finish[] } {
  const teams = lineup(show, game).map((roster) => roster.team);
  const ranks =
    ranksFromCheckpoints(
      checkpoints,
      teams.map((t) => t.id),
      game.ranking,
    ) ?? [];
  const finished = [...checkpoints]
    .sort((a, b) => a.atMs - b.atMs)
    .flatMap((c) => {
      const team = show.teamById.get(c.teamId);
      const rank = ranks.find((r) => r.teamId === c.teamId)?.rank;
      return team && rank ? [{ team, atMs: c.atMs, rank }] : [];
    });
  return { teams, finished };
}

export type MatchRow = { team: Team; wins: number; totalMs: number; rank: number };

/** A round robin's table: each team's match wins and total winning time, in place order. */
export function matchStandings(show: Show, game: Game, wins: readonly Checkpoint[]): MatchRow[] {
  const teams = lineup(show, game).map((roster) => roster.team);
  return ranksFromWins(
    wins,
    teams.map((t) => t.id),
  ).flatMap(({ teamId, rank }) => {
    const team = show.teamById.get(teamId);
    const mine = wins.filter((w) => w.teamId === teamId);
    return team ? [{ team, wins: mine.length, totalMs: mine.reduce((sum, w) => sum + w.atMs, 0), rank }] : [];
  });
}

/** A checkpoint time to the tenth, so two teams a split second apart still read differently: 1:23.4. */
export function formatSplit(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${tenths % 10}`;
}

/**
 * What the host sees beside each team when confirming the places: its checkpoint time, a round
 * robin's wins and winning time, or for an elimination game when it went out. Empty when the game
 * had no checkpoints, since then there is nothing to confirm.
 */
export function checkpointNotes(game: Game, checkpoints: readonly Checkpoint[], teams: readonly Team[], t: Catalog): Map<string, string> {
  const notes = new Map<string, string>();
  if (checkpoints.length === 0) return notes;
  if (game.type === 'roundrobin') {
    for (const team of teams) {
      const wins = checkpoints.filter((c) => c.teamId === team.id);
      notes.set(team.id, wins.length ? `🏆 ${wins.length} · ${formatSplit(wins.reduce((sum, w) => sum + w.atMs, 0))}` : '🏆 0');
    }
    return notes;
  }
  const out = isElimination(game.type) || game.ranking === 'first-loses';
  for (const team of teams) {
    const checkpoint = checkpoints.find((c) => c.teamId === team.id);
    if (!checkpoint) notes.set(team.id, isElimination(game.type) ? t.stage.checkpointNotes.stillIn : t.stage.checkpointNotes.noTime);
    else if (game.type === 'hotpotato') notes.set(team.id, t.stage.checkpointNotes.outAtMusic(formatSplit(checkpoint.atMs)));
    else
      notes.set(
        team.id,
        (out ? t.stage.checkpointNotes.outAt : game.type === 'guess' ? t.stage.checkpointNotes.guessedIn : t.stage.checkpointNotes.doneIn)(
          formatSplit(checkpoint.atMs),
        ),
      );
  }
  return notes;
}
