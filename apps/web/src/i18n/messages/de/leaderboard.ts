import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'Rangliste',
  playedOf: (played, total) => `${played} von ${total} gespielt`,
  noTeamsTitle: 'Noch keine Teams',
  noTeamsBody: 'Die Punkte erscheinen, sobald die Teams stehen.',
  gamesWon: 'Gewonnene Spiele',
  wonGame: (game) => `${game} gewonnen`,
};
