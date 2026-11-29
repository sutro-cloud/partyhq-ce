import type { CheckpointRanking, GameType, PlayMode } from '@playgiving/shared';

/** How each kind of game is named and explained: the host's editor, the game facts on screens, the remote. */
export const gameTypes: Record<GameType, { label: string; timeLabel: string; summary: string }> = {
  countdown: {
    label: 'Cuenta regresiva',
    timeLabel: 'Duración de la cuenta regresiva',
    summary: 'El reloj cuenta hacia atrás y el juego termina en cero. Toca cada equipo cuando termine.',
  },
  stopwatch: {
    label: 'Cronómetro',
    timeLabel: 'Límite de tiempo',
    summary: 'El reloj cuenta hacia adelante desde cero y el juego termina al llegar al límite de tiempo. Toca cada equipo cuando termine.',
  },
  guess: {
    label: 'Adivina la palabra',
    timeLabel: 'Tiempo por equipo',
    summary:
      'Los equipos juegan por turnos. Saca una palabra para cada equipo; aparece en la TV y su cronómetro corre hasta que la adivinan o se acaba el tiempo. Gana la adivinanza más rápida.',
  },
  roundrobin: {
    label: 'Todos contra todos',
    timeLabel: 'Tiempo por partida',
    summary:
      'Cada equipo juega contra todos los demás, de dos en dos. Toca al ganador de cada partida; quien tenga más victorias se lleva el 1.º y las victorias más rápidas desempatan.',
  },
  hotpotato: {
    label: 'Papa caliente',
    timeLabel: 'La música suena hasta',
    summary:
      'Juegan todos. La canción se detiene en un momento al azar, como máximo en este tiempo; toca a quien quede fuera y reanuda. Un equipo queda fuera cuando todos sus jugadores lo están, y el último equipo en pie se lleva el 1.º.',
  },
  randomaction: {
    label: 'Acción al azar',
    timeLabel: 'Tiempo',
    summary:
      'Juegan todos. Toca Mostrar acción para poner en la TV una acción al azar de tu lista; la misma puede repetirse. Toca a quien quede fuera; un equipo queda fuera cuando todos sus jugadores lo están, y el último equipo en pie se lleva el 1.º.',
  },
};

export const playModes: Record<PlayMode, { label: string; summary: string }> = {
  together: { label: 'Todos a la vez', summary: 'Todos los equipos juegan al mismo tiempo con un solo reloj.' },
  turns: { label: 'Uno por uno', summary: 'Los equipos juegan por turnos, cada uno con su propio reloj. Inicia cada turno desde el control remoto.' },
};

export const rankings: Record<CheckpointRanking, { label: string; summary: string }> = {
  'first-wins': { label: 'Gana quien termine primero', summary: 'El primer equipo en terminar queda 1.º, el siguiente 2.º, y así sucesivamente.' },
  'first-loses': {
    label: 'Pierde quien termine primero',
    summary: 'El primer equipo en terminar (o en salir) queda último; los equipos que siguen en juego al final comparten el 1.º.',
  },
};
