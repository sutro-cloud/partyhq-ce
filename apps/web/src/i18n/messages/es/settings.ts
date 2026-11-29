import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('es');

/** The host's Settings page: language, theme, the party's words, points, songs, party photos, and resetting scores. */
export const settings: Catalog['settings'] = {
  themeClear: 'Borrar tema personalizado',
  themeClearTitle: '¿Borrar el tema personalizado?',
  themeClearBody: 'Se borran su imagen, sus colores y su descripción. Puedes describir uno nuevo cuando quieras.',
  themeClearBodyActive: 'Se borran su imagen, sus colores y su descripción, y todas las pantallas vuelven a Fiesta. Puedes describir uno nuevo cuando quieras.',
  partyTitle: 'La fiesta',
  songsTitle: 'Canciones',
  title: 'Ajustes',
  saveSettings: 'Guardar ajustes',

  aiOffTitle: 'Algunas funciones de IA están desactivadas',
  aiOffBody: 'El administrador de esta sala no ha agregado las claves de IA que estas funciones necesitan, así que siguen desactivadas:',
  aiOffFeatures: {
    avatars: 'Avatares con IA, caras de reacción y temas personalizados (clave de OpenAI)',
    translations: 'Traducción de tus juegos para teléfonos en otros idiomas (clave de OpenAI)',
    voices: 'Lectura en voz alta de las acciones de Acción al azar (clave de OpenAI; mientras tanto la TV usa su propia voz)',
    videos: 'Videos de súper celebración (clave de Gemini)',
  },
  aiOffHowTo:
    'Para activarlas, abre el portal de administración, inicia sesión como el administrador que creó esta sala y agrega las claves en Claves de IA. Funcionan de inmediato.',
  openAdminPortal: 'Abrir el portal de administración',
  languageTitle: 'Idioma',
  roomLanguage: 'Idioma de la sala',
  roomLanguageHint: 'La TV habla en este idioma, los teléfonos empiezan con él y los juegos se escriben en él.',
  translateInto: 'Traducir el contenido de los juegos a',
  translationsReady: 'Todas las traducciones están al día.',
  translating: (left: number) => plural(left, { one: 'Traduciendo… falta # parte.', other: 'Traduciendo… faltan # partes.' }),
  translationsWaiting: (left: number) => plural(left, { one: '# parte está esperando traducción.', other: '# partes están esperando traducción.' }),
  translationFailed: (reason: string) => `La traducción se detuvo: ${reason}`,
  translationUnavailable:
    'La traducción necesita una clave de OpenAI en el portal de administración. Mientras tanto, los teléfonos en otros idiomas muestran tus propias palabras.',
  translateNow: 'Traducir ahora',
  translateIntoHint:
    'Los nombres e instrucciones de los juegos, y el título, el premio y el mensaje de bienvenida de la fiesta, se traducen con IA a estos idiomas para los teléfonos que los usen. Las palabras y acciones de los juegos nunca se traducen.',

  eventTitle: 'Título del evento',
  eventTitleHint: 'El gran título bamboleante de la TV.',
  prize: 'El premio',
  prizeHint: 'Se muestra en el podio del ganador.',
  prizePlaceholder: 'Primera elección de los pasteles',
  reactionCooldown: 'Pausa entre reacciones',
  reactionCooldownHint: 'Segundos que espera cada teléfono entre reacciones en la TV. 0 significa sin espera.',
  /** After a number of seconds, in an input. */
  secondsUnit: 's',
  superCelebrations: 'Súper celebraciones',
  superCelebrationsHint:
    'Los jugadores pueden crear un video corto con IA de su personaje celebrando y enviarlo a la TV, donde se reproduce a pantalla completa.',
  superCelebrationsOff: 'Esta sala no tiene una clave de Gemini en el portal de administración, así que todavía nadie puede crear una.',

  pointsTitle: 'Puntos por puesto',
  pointsBlurb:
    'Todos los juegos reparten puntos de la misma manera: cada equipo recibe los puntos del puesto en que terminó ese juego. Aquí defines cuántos puntos vale cada puesto, y se suman en la tabla de posiciones.',
  /** Spelled-out points in a sentence: "3 puntos". */
  points: (n: number) => plural(n, { one: '# punto', other: '# puntos' }),
  /** {first} is a place such as "1.º", {firstPoints} the points it earns. */
  exampleOnePlace: 'En cada juego, el equipo que llega en {first} recibe {firstPoints}.',
  exampleTwoPlaces: 'En cada juego, el equipo que llega en {first} recibe {firstPoints} y el que llega en {second} recibe {secondPoints}.',
  exampleTies:
    'Los equipos empatados comparten el puesto y ambos reciben sus puntos. El siguiente equipo se salta un puesto (dos equipos empatados en 1.º, luego 3.º).',
  exampleBelow: 'Los puestos por debajo del último de la lista reciben 0 puntos.',
  exampleRecalculates: 'Cambiar esto actualiza los puntajes de los juegos ya jugados.',
  /** Screen readers: the points field of one place, such as "1.º". */
  pointsForPlace: (place: string) => `Puntos por llegar en ${place}`,
  /** After a number of points, in an input. */
  pointsUnit: 'pts',
  removePlace: 'Quitar puesto',
  addPlace: 'Agregar puesto',

  joiningTitle: 'Unirse a la fiesta',
  joiningBlurb: 'Para una fiesta en tu propio Wi-Fi: los invitados escanean la TV para conectarse y luego inician sesión.',
  wifiName: 'Nombre del Wi-Fi',
  wifiNameHint: 'Se muestra en el lobby de la TV con un código QR para unirse. Déjalo vacío para no mostrar nada.',
  wifiNamePlaceholder: 'Casa de la Fiesta',
  wifiPassword: 'Contraseña del Wi-Fi',
  wifiPasswordHint: 'Todos los que estén en la sala la verán en la TV. Déjala vacía si la red es abierta.',
  joinMessage: 'Mensaje en la TV',
  joinMessageHint: (length: number, max: number) => `Se muestra debajo de la dirección del juego, después del Wi-Fi. ${length}/${max}`,
  joinMessagePlaceholder: '¡Toma un plato y elige tu nombre!',
  pickNameAtLogin: 'Elegir tu nombre al iniciar sesión',
  pickNameAtLoginHint:
    'Después del nombre de la sala, los invitados se eligen a sí mismos en una lista con los nombres de todos, así que solo necesitan la sala y su PIN. Cualquiera que conozca el nombre de la sala puede ver la lista.',

  /** The four songs, by the slot they fill. */
  songs: {
    defaultMusic: {
      title: 'Canción predeterminada',
      blurb: 'Suena en todos los juegos que no tienen su propia canción. Un juego aún puede elegir la suya o apagar la música.',
      remove: 'Quitar la canción predeterminada',
    },
    podiumMusic: {
      title: 'Canción del podio',
      blurb: 'Suena en la TV mientras el podio muestra a los ganadores. Sin canción aquí, el podio no tiene música.',
      remove: 'Quitar la canción del podio',
    },
    lobbyMusic: {
      title: 'Canción del lobby',
      blurb:
        'Suena en la TV en el lobby y sigue en los detalles de un juego; se pausa mientras se reproduce el video del juego. Sin canción aquí, el lobby queda en silencio.',
      remove: 'Quitar la canción del lobby',
    },
    tourMusic: {
      title: 'Canción del recorrido',
      blurb: 'Suena en la TV mientras muestra cómo usar la app. Sin canción aquí, el recorrido queda en silencio.',
      remove: 'Quitar la canción del recorrido',
    },
  },

  themeTitle: 'Tema',
  themeBlurb: 'Cambia el fondo, los colores y la mascota en todas las pantallas, al instante.',
  themeParty: 'Fiesta',
  themeThanksgiving: 'Acción de Gracias',
  themeChristmas: 'Navidad',
  themeCustom: 'Personalizado',
  themeEditColors: 'Editar colores',
  themeColorsBlurb: 'Cambia cualquier color que eligió la IA. Al generar un tema personalizado nuevo, se empieza otra vez con sus propios colores.',
  themeColorSkyTop: 'Cielo, arriba',
  themeColorSkyBottom: 'Cielo, abajo',
  themeColorPrimary: 'Botones',
  themeColorPrimaryHint: 'El botón principal de cada pantalla',
  themeColorHighlight: 'Resaltados',
  themeColorHighlightHint: 'Casillas elegidas, títulos y botones dorados',
  themeColorPanel: 'Segundo color',
  themeColorPanelHint: 'Etiquetas de información, iconos y algunos botones',
  themeColorPop: 'Letras del título',
  themeColorPopHint: 'Uno de los colores del título de la fiesta y de los destellos',
  themeColorChanged: 'Tu color',
  themeColorLowContrast: 'El texto oscuro se lee mal sobre este color. Prueba uno más claro, o quédatelo si te gusta.',
  themeColorsSave: 'Guardar colores',
  themeColorsReset: 'Restablecer colores',
  themeColorsResetTitle: '¿Restablecer los colores?',
  themeColorsResetBody: 'Se descartan tus colores y el tema vuelve a los que eligió la IA a partir de su imagen.',
  themeDescribe: 'Describe un tema personalizado',
  themeDescribeHint: 'La IA dibuja una mascota a partir de esto, y los colores salen de la mascota. Se activa cuando esté listo.',
  themePlaceholder: 'Una noche tenebrosa de Halloween con una calabaza vampiro gruñona',
  themeNeedsAi: 'Los temas personalizados necesitan una clave de OpenAI en el portal de administración.',
  themeFailed: (reason: string) => `El tema no salió bien: ${reason}`,
  themeDrawing: 'Dibujando tu tema… cerca de un minuto',
  themeRegenerate: 'Generar un tema personalizado nuevo',
  themeGenerate: 'Generar tema personalizado',

  photosTitle: 'Fotos de la fiesta',
  photosBlurb:
    'Fotos de la fiesta para la TV. El servidor guarda una copia más pequeña de cada una, del tamaño adecuado para la TV, y elimina el original en tamaño completo.',
  photosFloat: 'Hacerlas flotar detrás del podio',
  photosFloatHint: 'El podio de la TV desliza estas fotos por el fondo mientras muestra a los ganadores.',
  photosAddSome: 'Agrega algunas fotos para verlas allí.',
  photosFull: (max: number) => `Es el máximo que cabe en una sala (${max}). Elimina algunas para agregar más.`,
  photosAdd: 'Agregar fotos',
  /** While uploading: which photo of how many. */
  photosUploading: (current: number, total: number) => `Subiendo ${current} de ${total}…`,
  photosKeepAdding: 'Puedes seguir agregando mientras se suben estas.',
  photosPickMany: 'Elige todas las que quieras o suéltalas aquí.',
  photosSkipped: (max: number, skipped: number) =>
    plural(skipped, {
      one: `En una sala caben hasta ${max} fotos, así que se dejó fuera # foto.`,
      other: `En una sala caben hasta ${max} fotos, así que se dejaron fuera # fotos.`,
    }),
  photosCount: (count: number, max: number) => `${count} de ${max} fotos`,
  /** One failed upload in the list: the file's name, then why. */
  photoFailure: (file: string, reason: string) => `${file}: ${reason}`,
  photoUploadFailed: 'falló la subida',
  photoDelete: 'Eliminar foto',
  photoDeleteTitle: '¿Eliminar esta foto?',

  resetTitle: 'Reiniciar puntajes',
  resetBlurb: 'Borrar los resultados de un juego quita sus puntos y lo marca como no completado, para que puedas jugarlo otra vez.',
  resetNone: 'Ningún juego tiene puntajes todavía.',
  resetGameLabel: (game: string) => `Reiniciar los puntajes de ${game}`,
  resetGameTitle: (game: string) => `¿Reiniciar ${game}?`,
  resetGameBody: 'Sus resultados y puntos se quitan de la tabla de posiciones y se marca como no completado.',
  reset: 'Reiniciar',
  resetScores: 'Reiniciar puntajes',
  resetAll: 'Reiniciar todos los puntajes',
  resetAllTitle: '¿Reiniciar todos los puntajes?',
  resetAllBody:
    'Se borran los resultados y puntos de todos los juegos y todos se marcan como no completados. La tabla de posiciones vuelve a cero. No se puede deshacer.',
  /** The word to type is shown in capitals and stays the same in every language. */
  typeToConfirm: (word: string) => `Escribe ${word} para confirmar`,
  resetEverything: 'Reiniciar todo',
};
