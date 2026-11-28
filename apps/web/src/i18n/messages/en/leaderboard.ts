/** The phone's scores page. */
export const leaderboard = {
  title: 'Leaderboard',
  playedOf: (played: number, total: number) => `${played} of ${total} played`,
  noTeamsTitle: 'No teams yet',
  noTeamsBody: 'Scores show up once teams are picked.',
  /** Why two teams level on points are in this order. */
  gamesWon: 'Games won',
  wonGame: (game: string) => `Won ${game}`,
};
