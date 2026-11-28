import type { Catalog } from '../en/index.ts';

/** The phone's scores page. */
export const leaderboard: Catalog['leaderboard'] = {
  title: 'Tabla de posiciones',
  playedOf: (played: number, total: number) => `${played} de ${total} jugados`,
  noTeamsTitle: 'Aún no hay equipos',
  noTeamsBody: 'Los puntajes aparecen cuando se arman los equipos.',
  /** Why two teams level on points are in this order. */
  gamesWon: 'Juegos ganados',
  wonGame: (game: string) => `Ganó ${game}`,
};
