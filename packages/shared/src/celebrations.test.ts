import { describe, expect, it } from 'vitest';
import { isCelebration } from './celebrations.ts';
import { GameId, PlayerId, TeamId } from './ids.ts';
import type { LiveState } from './live.ts';

const pie = GameId.parse('pie');
const [red, blue] = [TeamId.parse('red'), TeamId.parse('blue')];
const [ann, bo] = [PlayerId.parse('ann'), PlayerId.parse('bo')];
const rosters = [
  { teamId: red, playerIds: [ann] },
  { teamId: blue, playerIds: [bo] },
];
const playing = (checkpoints: { teamId: TeamId; atMs: number }[]): LiveState => ({
  phase: 'playing',
  gameId: pie,
  tiebreak: null,
  goAt: 0,
  endsAt: 60_000,
  durationMs: 60_000,
  checkpoints,
  word: null,
  used: [],
});
const turn = (checkpoints: { teamId: TeamId; atMs: number; round?: number }[], index = 0): LiveState => ({
  phase: 'turn',
  gameId: pie,
  tiebreak: null,
  rounds: [
    [red, blue],
    [blue, red],
  ],
  index,
  word: null,
  used: [],
  timer: { state: 'running', endsAt: 60_000 },
  durationMs: 60_000,
  checkpoints,
});
const action = (outs: { playerId: PlayerId; round: number }[]): LiveState => ({
  phase: 'action',
  gameId: pie,
  tiebreak: null,
  round: 1,
  action: 'TURKEY!',
  decoy: false,
  startedAt: 0,
  outs,
  checkpoints: [],
});

describe('celebrations', () => {
  it('cheers the last team to finish, not each one', () => {
    expect(isCelebration(playing([]), playing([{ teamId: red, atMs: 1000 }]), 'stopwatch', rosters)).toBe(false);
    const done: LiveState = {
      phase: 'results',
      gameId: pie,
      tiebreak: null,
      checkpoints: [
        { teamId: red, atMs: 1000 },
        { teamId: blue, atMs: 2000 },
      ],
    };
    expect(isCelebration(playing([{ teamId: red, atMs: 1000 }]), done, 'stopwatch', rosters)).toBe(true);
    // Ending the game early, with a team still out there, is no celebration.
    expect(
      isCelebration(playing([]), { phase: 'results', gameId: pie, tiebreak: null, checkpoints: [{ teamId: red, atMs: 1000 }] }, 'countdown', rosters),
    ).toBe(false);
  });

  it('cheers every guess of a word everybody is guessing', () => {
    expect(isCelebration(playing([]), playing([{ teamId: blue, atMs: 1000 }]), 'guess', rosters)).toBe(true);
  });

  it('cheers a match won, a word guessed, or a turn finished', () => {
    expect(isCelebration(turn([]), turn([{ teamId: red, atMs: 900, round: 0 }], 1), 'roundrobin', rosters)).toBe(true);
    expect(isCelebration(turn([]), turn([], 1), 'roundrobin', rosters)).toBe(false);
  });

  it('cheers an elimination game down to its last team', () => {
    expect(isCelebration(action([]), action([{ playerId: ann, round: 1 }]), 'randomaction', rosters)).toBe(true);
    expect(isCelebration(action([{ playerId: ann, round: 1 }]), action([{ playerId: ann, round: 1 }]), 'randomaction', rosters)).toBe(false);
  });

  it('never cheers across games', () => {
    expect(isCelebration(turn([]), { ...turn([{ teamId: red, atMs: 1 }]), gameId: GameId.parse('other') } as LiveState, 'guess', rosters)).toBe(false);
  });
});
