import type { GameType } from './gameTypes.ts';
import { teamsLeft, type LiveState, type Roster } from './live.ts';

/**
 * Whether going from `prev` to `next` is a moment the TV celebrates: a game where every team made
 * it to the finish, a match won or a word guessed, a turn finished, or an elimination game down
 * to its last team. Running out of time is the clock's moment, so the views decide that one.
 * `rosters` is the game's lineup, team by team.
 */
export function isCelebration(prev: LiveState, next: LiveState, type: GameType, rosters: readonly Roster[]): boolean {
  if (!('gameId' in prev) || !('gameId' in next) || prev.gameId !== next.gameId) return false;
  const before = 'checkpoints' in prev ? prev.checkpoints.length : 0;
  const after = 'checkpoints' in next ? next.checkpoints.length : 0;

  // Everyone at once: the last team to finish ends the game, straight into the results.
  if ((prev.phase === 'playing' || prev.phase === 'paused') && next.phase === 'results') {
    return rosters.length > 0 && rosters.every((r) => next.checkpoints.some((c) => c.teamId === r.teamId));
  }
  // A word guessed with every team guessing at once.
  if (prev.phase === 'playing' && next.phase === 'playing') return type === 'guess' && after > before;
  // A turn or match ends with a time: a word guessed, a turn finished, a match won.
  if (prev.phase === 'turn' && (next.phase === 'turn' || next.phase === 'results')) return after > before;
  // An elimination game down to its last team.
  if ((prev.phase === 'potato' || prev.phase === 'action') && next.phase === prev.phase) {
    return teamsLeft(prev.outs, rosters).length > 1 && teamsLeft(next.outs, rosters).length === 1;
  }
  return false;
}
