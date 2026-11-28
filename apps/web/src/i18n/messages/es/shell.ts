import type { Catalog } from '../en/index.ts';

/** The phone's frame (tabs, log out), the host's navigation, and the TV's start splash. */
export const shell: Catalog['shell'] = {
  tabs: {
    home: 'Inicio',
    games: 'Juegos',
    scores: 'Puntajes',
    host: 'Anfitrión',
    logOut: 'Salir',
  },
  /** Names the bottom tab bar for screen readers. */
  mainNav: 'Principal',
  logOutConfirm: {
    title: '¿Cerrar sesión?',
    body: 'Necesitarás tu usuario y tu PIN para volver a entrar.',
    confirm: 'Cerrar sesión',
  },
  /** The host's own navigation. */
  hostNav: {
    label: 'Anfitrión',
    remote: 'Control',
    players: 'Jugadores',
    teams: 'Equipos',
    games: 'Juegos',
    settings: 'Ajustes',
  },
  tv: {
    start: 'Toca para iniciar el show',
    startHint: 'Un toque activa el sonido y llena la pantalla',
    logOut: 'Cerrar sesión',
  },
};
