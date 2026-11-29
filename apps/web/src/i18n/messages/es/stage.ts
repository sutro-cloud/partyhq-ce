import type { ReactionKind, TieSplit } from '@playgiving/shared';
import type { Catalog } from '../en/index.ts';

/**
 * Owned by the stage screens: what the TV and the phones' "Happening now" show. Keys are named for what the text is
 * for, not for its wording. Where a sentence holds a score or a place, the component passes them already written
 * with `t.common.points` and `t.common.ordinal`.
 */
export const stage: Catalog['stage'] = {
  /** The heading over a game's rules, and the title of its how-to video. */
  howToPlay: 'Cómo se juega',
  /** Stands in for a player who no longer exists when a super celebration names its cast. */
  someone: 'Alguien',
  /** The names of the players starring in a super celebration, in one phrase: "Ana y Beto". */
  castList: (names: string[]) => names.join(' y '),
  gameRemoved: {
    title: 'Ese juego se eliminó',
    hint: 'Esperando a que el anfitrión elija otro.',
  },
  noAnimation: 'Esta pantalla no puede dibujar la animación del juego.',
  songPlayer: 'Canción del juego',
  joinCard: {
    wifiTitle: 'Conéctate al Wi-Fi',
    /** The step after the Wi-Fi one. */
    thenOpenGame: 'Luego abre el juego',
    joinGame: 'Únete al juego',
    wifiName: 'Nombre',
    wifiPassword: 'Contraseña',
    open: 'Abre',
    room: 'Sala',
    /** What a screen reader says for the Wi-Fi QR code. */
    scanWifi: (name: string) => `Escanea para unirte al Wi-Fi ${name}`,
    scanGame: (address: string) => `Escanea para abrir ${address}`,
  },
  standings: {
    /** A place on a podium or a row: "Puesto 2". */
    place: (n: number) => `Puesto ${n}`,
  },
  /** Why a team level on points with another still got a place of its own: `short` beside the place, `long` in full. */
  tieSplit: {
    tiebreak: { short: 'desempate', long: 'Empatados en puntos, ubicados por un juego de desempate.' },
    countback: { short: 'por posiciones', long: 'Empatados en puntos, ubicados por posiciones: más 1.º puestos y, después, más 2.º.' },
  } satisfies Record<Exclude<TieSplit, null>, { short: string; long: string }>,
  lobby: {
    hostPicking: 'El anfitrión está eligiendo el siguiente juego',
    waitingForHost: 'Esperando al anfitrión',
    noPlayers: 'Aún no hay jugadores',
    teamsBeingPicked: 'Todavía se están armando los equipos',
    /** A team's standing on its card: "1.º · 12 pts". Both values arrive written out. */
    placeLine: (place: string, points: string) => `${place} · ${points}`,
    gamesWon: 'Juegos ganados',
    wonGame: (game: string) => `Ganó ${game}`,
  },
  /** What lobby players say in their speech bubbles. `{team}` is the speaker's team, `{rival}` a player on another team, `{rivalTeam}` another team. */
  chatter: {
    cheer: ['¡Vamooos!', '¡{team} hasta el final!', '¡Que empiece!', '¡Nací para esto!', '¡Hora de jugar!'],
    laugh: ['¡JAJAJA!', '¿Viste la cara de {rival}?', '¡No puedo parar de reír!', '¿Quién invitó a {rival}?', 'Esto se va a poner bueno.'],
    flex: ['Muy fácil.', 'Ese trofeo es mío.', 'Nadie le gana a {team}.', 'Llevo todo el año practicando.', 'Calentando… listo.'],
    taunt: ['¡Muy lento!', '¡Buen intento, {rivalTeam}!', '¡Te vas a caer, {rival}!', '¡A que no me alcanzas!', '¿Miedo, {rival}?'],
    dance: ['¡Miren estos pasos!', '¿Quién puso la música?', '¡Baile previo al juego!', '¡Hora del trote del pavo!', '¡Siente el ritmo, {rival}!'],
    shock: ['¡NO PUEDE SER!', 'Espera, ¿vamos a jugar ESO?', '¿Quién se comió todo el pastel?', '¡¿{rival} está aquí?!', '¿El pavo se acaba de mover?'],
    love: [
      '¡Feliz Día de Acción de Gracias!',
      '¡Los quiero mucho!',
      '¡Qué agradecidos estamos por {team}!',
      '¡La mejor fiesta!',
      'Pásame el pastel, por favor.',
    ],
    sad: ['Noooo…', 'Sigo con la panza llena…', '¿Podemos pedir la revancha?', '¿Adónde se fue el pastel?', 'A {rivalTeam} le salió la suerte.'],
    cry: ['*sollozando*', '¡Volveremos!', '¿Ya terminó?', 'Quiero a mi mamá.', 'Que alguien me abrace.'],
  } satisfies Record<ReactionKind, string[]>,
  overview: {
    /** The pill above the game's name. */
    upNext: (number: number) => `Sigue · Juego ${number}`,
    gameNumber: (number: number, total: number) => `Juego ${number} de ${total}`,
    /** The pill when the game is a tiebreaker; `points` arrives written out ("12 pts"). */
    tiebreakerTied: (points: string) => `Desempate · empatados en ${points}`,
    noInstructions: '¡El anfitrión explicará este!',
    whosPlaying: 'Quién juega',
    wholeTeam: 'Todo el equipo',
    /** The facts pill, by game type; durations arrive written out ("1 min 30 s"). */
    facts: {
      stopwatch: (duration: string) => `Cronómetro · hasta ${duration}`,
      guess: (duration: string) => `Adivina la palabra · ${duration} por equipo`,
      roundrobin: (duration: string) => `Todos contra todos · ${duration} por partida`,
      hotpotato: 'Papa caliente · último equipo en pie',
      randomaction: 'Acción al azar · último equipo en pie',
    },
    oneTeamAtATime: 'Un equipo a la vez',
    allTeamsAtOnce: 'Todos los equipos a la vez',
  },
  playing: {
    go: '¡YA!',
    paused: 'EN PAUSA',
    /** Split over two lines at the line break. */
    timeUp: '¡SE ACABÓ\nEL TIEMPO!',
    guessersTurnAway: '¡Quienes adivinan, voltéense!',
    wordOnTv: 'La palabra está en la TV',
  },
  turn: {
    teamTurn: (team: string) => `Turno de ${team}`,
    getReady: 'Prepárense…',
    paused: 'En pausa',
    timeUp: '¡Se acabó el tiempo!',
    guesserTurnAway: '¡Quien adivina, voltéese y no mire la pantalla!',
    hostDrawingWord: 'El anfitrión está sacando una palabra…',
    timeUpWordWas: '¡Se acabó el tiempo! La palabra era',
    wordIs: 'La palabra es',
    wordOnTv: 'La palabra está en la TV',
    phonesNeverShow: 'Los teléfonos nunca la muestran, así que nadie puede espiar.',
    noGuess: 'sin respuesta',
    now: 'ahora',
  },
  match: {
    /** The header pill: the game, then which match this is. */
    header: (game: string, number: number, total: number) => `${game} · Partida ${number} de ${total}`,
    vs: 'VS',
    /** Between the two teams of a scheduled match: "Rojos v Azules". */
    versus: 'v',
    timeUpNoWinner: '¡Se acabó el tiempo! Sin ganador',
    draw: 'empate',
  },
  elimination: {
    round: (n: number) => `Ronda ${n}`,
    musicOn: 'Música sonando',
    musicStopped: 'Música detenida',
    stop: '¡ALTO!',
    whosStillIn: '¿Quién sigue en juego?',
    getReady: 'Prepárense',
    action: (n: number) => `Acción ${n}`,
    randomAction: 'Acción al azar',
    getReadyFirstAction: 'Prepárense para la primera acción…',
    /** `team` arrives with its emoji. */
    lastStanding: (team: string) => `¡${team} es el último equipo en pie!`,
    stillIn: (still: number, total: number) => `${still} de ${total} en juego`,
    out: '¡Fuera!',
    outStamp: 'FUERA',
  },
  results: {
    deliberating: 'El jurado está deliberando…',
    title: '¡Resultados!',
    standings: 'Posiciones',
    tiebreakerTitle: (game: string) => `Desempate · ${game}`,
  },
  podium: {
    champions: '¡Campeones!',
    /** Read aloud for the scrolling badges; `games` is the list of names. */
    gamesWon: (games: string) => `Juegos ganados: ${games}`,
  },
  takeover: {
    superCelebration: (names: string) => `¡La súper celebración de ${names}!`,
  },
  /** The line beside each team when the host confirms places. Times arrive as "1:23.4". */
  checkpointNotes: {
    stillIn: 'Sigue en juego',
    noTime: 'Sin tiempo',
    outAtMusic: (time: string) => `Fuera a los ${time} de música`,
    outAt: (time: string) => `Fuera a los ${time}`,
    guessedIn: (time: string) => `Adivinó en ${time}`,
    doneIn: (time: string) => `Terminó en ${time}`,
  },
};
