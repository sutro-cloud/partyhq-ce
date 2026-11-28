import type { Catalog } from '../en/index.ts';

/** Owned by the home screens. Keys are named for what the text is for, not for its wording. */
export const home: Catalog['home'] = {
  live: 'En vivo',
  offline: 'Sin conexión',
  reconnecting: 'Reconectando',
  editCharacter: 'Edita tu personaje',
  characterTitle: 'Tu personaje',
  makeCharacter: 'Crea tu personaje',
  noTeamYet: 'Aún sin equipo',
  knockedOut: (game: string) => `Quedaste fuera de ${game}`,
  playingNow: (game: string) => `¡Te toca en ${game}!`,
  sittingOut: (game: string) => `No juegas en ${game}`,
  /** The team's place and score, already written out: "2.º · 5 pts". */
  standing: (place: string, points: string) => `${place} · ${points}`,
  standings: 'Posiciones',
  noTeamsTitle: 'Aún no hay equipos',
  noTeamsBody: 'El anfitrión todavía está armando los equipos.',
  happeningNow: 'Ahora mismo',
  myTeam: 'Mi equipo',
  mySettings: 'Mis ajustes',
  you: 'Tú',
};
