import type { Catalog } from '../en/index.ts';

/** Super celebrations: the page where a guest films a victory video, and the way into it from Home. */
export const celebrate: Catalog['celebrate'] = {
  yoursFull: (max: number) => `Ya tienes ${max} súper celebraciones, el máximo por jugador. Elimina una de abajo para crear otra.`,
  pausedOnTv: 'Quien organiza pausó las súper celebraciones en la TV por ahora. Tu video está guardado: envíalo cuando vuelvan.',
  title: 'Súper celebración',
  intro: 'Un video generado de personajes en un momento de celebración. Míralo aquí y luego envíalo a la TV para todos.',
  entryBlurb: 'Videos de victoria con IA de cualquiera, en la TV',
  /** Suggested descriptions to start from. */
  ideas: ['Surfeando una ola gigante de salsa mientras el público enloquece', 'Levantando el trofeo de los ganadores sobre una carroza de pasteles'],
  /** A suggestion that stars you and a rival from another team. */
  tauntIdea: (self: string, rival: string, team: string) => `${self} burlándose de ${rival}, del equipo ${team}, después de ganar el último juego`,
  you: 'Tú',
  descriptionLabel: '¿Cuál es la celebración?',
  descriptionHint: 'Describe el lugar y lo que pasa. El video dura unos 6 segundos.',
  whoIsInIt: '¿Quién sale?',
  whoIsInItHint: 'Elige uno o dos personajes. No tienes que ser tú.',
  /** People the description names who are not picked: the video AI would make up how they look. */
  missingFromCast: (names: string, count: number) =>
    count === 1
      ? `${names} aparece en tu descripción pero no está elegido, así que el video inventará su aspecto.`
      : `${names} aparecen en tu descripción pero no están elegidos, así que el video inventará su aspecto.`,
  pickThemBelow: 'Elígelos abajo para usar su personaje.',
  onlyTwoStar: 'Solo dos personajes pueden protagonizar un video.',
  noCharacterYet: 'Todavía no tiene personaje.',
  sending: 'Enviando…',
  make: 'Crear mi celebración',
  takesAWhile: 'Tarda unos minutos. Puedes salir de esta página; sigue trabajando.',
  status: {
    nextInLine: 'Sigue en la fila',
    waiting: (ahead: number) => `En la fila · ${ahead} por delante`,
    filming: '🎬 Filmando… normalmente de 1 a 3 minutos',
    ready: '¡Listo!',
    failed: 'No salió bien',
  },
  onTv: 'En la TV',
  sendToTv: 'Enviar a la TV',
  starring: (names: string) => `Protagonizan: ${names}`,
  starringAskedBy: (names: string, asker: string) => `Protagonizan: ${names} · pedido por ${asker}`,
  editAndTryAgain: 'Editar y volver a intentar',
  deleteConfirm: { title: '¿Eliminar esta celebración?', body: 'El video se pierde para siempre.' },
  readyTitle: '¡Tu video está listo!',
  preview: 'Vista previa',
  dismiss: 'Descartar',
  previewTitle: 'Tu celebración',
  failedTitle: 'No se pudo crear tu video',
  videoOffTitle: 'La IA de video no está disponible esta noche',
  videoOffBody: 'Esta sala no tiene una clave de Gemini en el portal de administración, así que todavía nadie puede crear una.',
  turnedOffTitle: 'Las súper celebraciones están desactivadas',
  turnedOffBody: 'El anfitrión las desactivó por ahora.',
  noCharactersTitle: 'Todavía nadie tiene personaje',
  noCharactersBody: 'El video lo protagonizan los personajes de la fiesta. Toca tu foto en la pestaña Inicio para crear el tuyo.',
  inTheWorks: 'Tu celebración está en marcha. Podrás crear otra cuando termine.',
  everyones: 'Celebraciones de todos',
  yours: 'Tus celebraciones',
};
