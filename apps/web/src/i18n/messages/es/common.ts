import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('es');

/** Words every screen uses. Add here only what is truly generic; a feature's own wording lives in its namespace. */
export const common: Catalog['common'] = {
  host: 'Anfitrión',
  jumpTo: 'Ir a',
  appName: 'PlayGiving',
  save: 'Guardar',
  saving: 'Guardando…',
  cancel: 'Cancelar',
  close: 'Cerrar',
  delete: 'Eliminar',
  done: 'Listo',
  edit: 'Editar',
  back: 'Atrás',
  next: 'Siguiente',
  tryAgain: 'Intentar de nuevo',
  loading: 'Cargando…',
  tuningIn: 'Sintonizando…',
  yes: 'Sí',
  no: 'No',
  on: 'Sí',
  off: 'No',
  backToLobby: 'Volver al lobby',
  /** "1.º", "2.º", "3.º": a place in a ranking. */
  ordinal: (n: number) => `${n}.º`,
  /** "{n} pts", after a score. */
  points: (n: number) => plural(n, { one: '# pt', other: '# pts' }),
  /** A game length: "45 s", "1 min", "1 min 30 s". */
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
  },
  players: (n: number) => plural(n, { one: '# jugador', other: '# jugadores' }),
  teams: (n: number) => plural(n, { one: '# equipo', other: '# equipos' }),
  games: (n: number) => plural(n, { one: '# juego', other: '# juegos' }),
  language: {
    label: 'Idioma',
    /** The player follows the room's language; the name is in that language. */
    followRoom: (name: string) => `Idioma de la sala (${name})`,
  },
  errors: {
    unreachable: 'No se puede conectar con el servidor de la fiesta. Revisa el Wi-Fi.',
    generic: 'Algo salió mal.',
    status: (status: number) => `Algo salió mal (${status}).`,
    contractDrift: 'El servidor envió una respuesta inesperada. Recarga la página.',
  },
};
