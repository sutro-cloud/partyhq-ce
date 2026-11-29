import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('es');

/** The host's Games list, the new-game form, and the ready-made game library. */
export const adminGames: Catalog['adminGames'] = {
  summary: {
    button: 'Resumen de jugadores',
    title: 'Quién juega qué',
    hint: 'Cada jugador y los juegos en los que está, en orden de juego. Toca un juego para ver su nombre; los atenuados ya se jugaron.',
    gameCount: (count: number) => plural(count, { one: '# juego', other: '# juegos' }),
  },
  gamesFull: (max: number) => `Una sala admite hasta ${max} juegos. Elimina uno para agregar otro.`,
  materialsReady: 'Materiales listos',
  materialsWarning: (count: number) =>
    plural(count, {
      one: '# juego aún necesita materiales. Márcalos cuando estén listos.',
      other: '# juegos aún necesitan materiales. Márcalos cuando estén listos.',
    }),
  materialsCount: (ready: number, total: number) => `Materiales ${ready}/${total}`,
  whatYouNeed: 'Lo que necesitas',
  perTeam: (count: number) => `${count} por equipo`,
  wholeTeam: 'Todo el equipo',
  deal: {
    button: 'Elegir jugadores',
    title: '¿Elegir jugadores al azar?',
    body: 'Cada juego aún sin jugar que tenga un número de jugadores por equipo recibe jugadores nuevos de cada equipo, elegidos al azar. Primero van quienes han jugado menos. Los juegos completados, el juego en la TV y los juegos sin número conservan sus jugadores.',
    confirm: 'Elegir jugadores',
    done: 'Jugadores nuevos elegidos. Cada juego muestra quién juega.',
  },
  listSearchLabel: 'Buscar juegos',
  listSearchPlaceholder: 'Busca en tus juegos',
  listNoMatch: 'Ningún juego coincide.',
  reorderOff: 'Borra la búsqueda para arrastrar los juegos a un nuevo orden.',
  title: 'Juegos',
  library: 'Biblioteca',
  /** The button that adds one game. */
  addGame: 'Juego',
  emptyTitle: 'Aún no hay juegos',
  /** {library} is a link to the library. */
  emptyBody: 'Agrega tu primer minijuego o elige uno de los ya hechos en la {library}.',
  emptyLibraryLink: 'biblioteca',
  newGameTitle: 'Nuevo juego',
  gameName: 'Nombre del juego',
  gameNameHint: 'Después agregarás las reglas, el video y la música.',
  gameNamePlaceholder: 'Rellena el pavo',
  createGame: 'Crear juego',
  reorder: (game: string) => `Reordenar ${game}`,
  hasVideo: 'Tiene video',
  noVideo: 'Sin video',
  song: {
    own: { label: 'Canción propia', hint: 'Suena su propia canción.' },
    default: { label: 'Canción por defecto', hint: 'Suena la canción por defecto de Ajustes.' },
    off: { label: 'Sin música', hint: 'Configurado sin música.' },
    missing: { label: 'Sin canción por defecto', hint: 'Sonaría la canción por defecto, pero Ajustes no tiene ninguna, así que queda en silencio.' },
    needed: { label: 'Necesita una canción', hint: 'La papa caliente no puede empezar sin canción: dale una o elige una canción por defecto en Ajustes.' },
  },
  played: 'Jugado',

  allGames: 'Todos los juegos',
  libraryTitle: 'Biblioteca de juegos',
  libraryBlurb: 'Juegos ya hechos. Al agregar uno, se copia a esta sala y puedes cambiarle lo que quieras.',
  searchLabel: 'Buscar en la biblioteca',
  searchPlaceholder: 'Busca: vasos, baile, adivinar…',
  allTypes: 'Todos los tipos',
  opening: 'Abriendo la biblioteca…',
  noMatchTitle: 'Ningún juego coincide',
  clearSearch: 'Borrar la búsqueda',
  /** How many games a search or filter found. */
  gamesMatch: (count: number) => plural(count, { one: '# juego coincide', other: '# juegos coinciden' }),
  inThisRoom: 'En esta sala',
  preview: 'Vista previa',
  previewLabel: (game: string) => `Vista previa de ${game}`,
  addToRoom: 'Agregar a esta sala',
  adding: 'Agregando…',
  addedToRoom: 'Agregado a esta sala',
  editIt: 'Editarlo',
  howToPlay: 'Cómo se juega',
  noRules: 'Aún no hay reglas escritas.',
  wordsToGuess: 'Palabras para adivinar',
  actions: 'Acciones',
  /** The heading over a template's word list: the list's name, then how many. */
  wordsHeading: (label: string, count: number) => `${label} (${count})`,
};
