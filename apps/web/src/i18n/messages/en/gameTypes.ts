import type { CheckpointRanking, GameType, PlayMode } from '@playgiving/shared';

/** How each kind of game is named and explained: the host's editor, the game facts on screens, the remote. */
export const gameTypes: Record<GameType, { label: string; timeLabel: string; summary: string }> = {
  countdown: {
    label: 'Countdown',
    timeLabel: 'Countdown length',
    summary: 'The timer counts down and the game ends at zero. Tap each team when it finishes.',
  },
  stopwatch: {
    label: 'Stopwatch',
    timeLabel: 'Time limit',
    summary: 'The timer counts up from zero and the game ends at the time limit. Tap each team when it finishes.',
  },
  guess: {
    label: 'Guess the word',
    timeLabel: 'Time per team',
    summary:
      'Teams take turns. Draw a word for each team; it shows on the TV, and their stopwatch runs until they guess it or time runs out. The fastest guess wins.',
  },
  roundrobin: {
    label: 'Round robin',
    timeLabel: 'Time per match',
    summary: 'Every team plays every other team, two at a time. Tap the winner of each match; the most wins takes 1st, and faster wins break ties.',
  },
  hotpotato: {
    label: 'Hot potato',
    timeLabel: 'Music plays up to',
    summary:
      'Everybody plays. The song stops at a random moment, up to this long; tap whoever is out, then resume. A team is out when all its players are, and the last team standing takes 1st.',
  },
  randomaction: {
    label: 'Random action',
    timeLabel: 'Time',
    summary:
      'Everybody plays. Tap Show action to put a random action from your list on the TV; the same one can come up again. Tap whoever is out; a team is out when all its players are, and the last team standing takes 1st.',
  },
};

export const playModes: Record<PlayMode, { label: string; summary: string }> = {
  together: { label: 'All at once', summary: 'Every team plays at the same time against one clock.' },
  turns: { label: 'One at a time', summary: 'Teams take turns, each with its own clock. Start each turn from the remote.' },
};

export const rankings: Record<CheckpointRanking, { label: string; summary: string }> = {
  'first-wins': { label: 'First to finish wins', summary: 'The first team to finish is 1st, the next is 2nd, and so on.' },
  'first-loses': { label: 'First to finish loses', summary: 'The first team to finish (or drop out) is last; the teams still going at the end share 1st.' },
};
