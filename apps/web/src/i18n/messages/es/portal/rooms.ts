import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The list of the host's rooms, and the buttons each room card shares with its own page. */
export const rooms: Catalog['rooms'] = {
  title: 'Tus salas',
  newRoom: 'Nueva sala',
  finding: 'Buscando tus salas…',
  emptyTitle: 'Aún no hay salas',
  emptyBody: 'Una sala es una fiesta: sus jugadores, equipos, juegos y puntajes. Crea una y luego envía su nombre a todos.',
  makeFirst: 'Crea tu primera sala',
  demoRoom: 'Prueba una sala de demostración',
  makingDemo: 'Preparando la demostración…',
  demoHint: 'O prueba una sala de demostración: tres equipos de jugadores inventados y diez juegos listos para jugar. Todos los PIN son 1234.',
  /** `date` is already formatted. */
  madeOn: (date: string) => `Creada el ${date}`,
  manage: 'Administrar',
  /** Bold `{url}` and `{room}`. */
  guestsJoin: 'Los invitados se unen en {url} con la sala {room}',
  /** After a game count: "3 juegos · 1 jugado". */
  gamesPlayed: (n: number) => (n === 1 ? '1 jugado' : `${n} jugados`),
  openTv: 'Abrir la TV',
  hostRemote: 'Control remoto del anfitrión',
};
