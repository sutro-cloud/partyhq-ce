import type { Catalog } from '../en/index.ts';

/** The phone's list of games and a game's page. */
export const games: Catalog['games'] = {
  title: 'Juegos',
  noneTitle: 'Aún no hay juegos',
  noneBody: 'El anfitrión todavía no ha agregado minijuegos.',
  filterAll: (count: number) => `Todos los juegos (${count})`,
  filterMine: (count: number) => `Mis juegos (${count})`,
  notInAnyTitle: 'Todavía no estás en ningún juego',
  notInAnyBody: 'El anfitrión elige quién juega cada juego. Vuelve más tarde o mira todos los juegos.',
  hasVideo: 'Tiene video',
  hasMusic: 'Tiene música',
  youPlay: 'Tú juegas',
  played: 'Jugado',
  notFoundTitle: 'Juego no encontrado',
  backToGames: 'Volver a los juegos',
  allGames: 'Todos los juegos',
  hostWillExplain: '¡El anfitrión explicará este!',
  whoIsPlaying: 'Quién juega',
  howItWent: 'Cómo salió',
};
