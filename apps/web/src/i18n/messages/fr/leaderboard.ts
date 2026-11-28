import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'Classement',
  playedOf: (played: number, total: number) => `${played} jeu(x) joué(s) sur ${total}`,
  noTeamsTitle: 'Pas encore d’équipes',
  noTeamsBody: 'Les scores apparaissent dès que les équipes sont choisies.',
  gamesWon: 'Jeux gagnés',
  wonGame: (game: string) => `A gagné ${game}`,
};
