import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';
import { pluralizer } from '../../../plural.ts';

const plural = pluralizer('es');

/** Words every page uses. Add here only what is truly generic; a page's own wording lives in its namespace. */
export const common: Catalog['common'] = {
  /** The browser tab's title. */
  pageTitle: 'Party HQ · Portal de administración',
  hostHq: 'Portal de administración',
  tryAgain: 'Intentar de nuevo',
  save: 'Guardar',
  /** What the loading screen says until a page names what it waits for. */
  warmingUp: 'Calentando el horno…',
  language: 'Idioma',
  allRooms: 'Todas las salas',
  backToRooms: 'Volver a tus salas',
  roomName: 'Nombre de la sala',
  displayName: 'Nombre visible',
  username: 'Usuario',
  players: (n: number) => plural(n, { one: '# jugador', other: '# jugadores' }),
  teams: (n: number) => plural(n, { one: '# equipo', other: '# equipos' }),
  games: (n: number) => plural(n, { one: '# juego', other: '# juegos' }),
};
