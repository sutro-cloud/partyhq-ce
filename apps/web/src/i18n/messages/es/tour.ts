import type { Catalog } from '../en/index.ts';

/** Owned by the tour screens. Keys are named for what the text is for, not for its wording. */
export const tour: Catalog['tour'] = {
  heading: 'Juega desde tu teléfono',
  /** The frame that shows the real app, for screen readers. */
  phoneFrameTitle: 'La app en el teléfono de un invitado',
  steps: {
    join: {
      title: 'Únete a la fiesta',
      /** `address` is the web address to open and `room` the room's name; either may be unknown. `pickName` is true when the login lists names instead of asking for a username. */
      caption: (info: { address: string | null; room: string | null; pickName: boolean }) =>
        `${info.address ? `Abre ${info.address} en tu teléfono` : 'Abre el juego en tu teléfono'}, escribe el nombre de la sala${info.room ? ` (${info.room})` : ''} y ${info.pickName ? 'elige tu nombre y escribe tu PIN' : 'escribe tu usuario y tu PIN'}.`,
    },
    react: {
      title: 'Reacciona en la TV',
      caption: 'Toca una cara en Inicio y tu personaje aparece aquí mismo, en la TV. Escribe antes unas palabras y tu personaje las gritará.',
    },
    games: {
      title: 'Mira los juegos',
      caption: 'La pestaña Juegos tiene todos los juegos: quién juega, cómo se juega y el video que lo explica.',
    },
    scores: {
      title: 'Sigue los puntajes',
      caption: 'Puntajes muestra los puntos de cada equipo y quién va ganando, actualizado después de cada juego.',
    },
    celebrate: {
      title: 'Crea una súper celebración',
      caption: 'Describe una escena, elige uno o dos personajes y la IA crea un video corto con ellos de protagonistas. Cuando esté listo, envíalo a la TV.',
    },
  },
  /** What the guest shouts in the demo: with their team, or without. */
  shout: {
    forTeam: (team: string) => `¡Vamos, ${team}!`,
    noTeam: '¡La mejor fiesta!',
  },
  /** Example super celebrations the tour plays: a short name and the scene described to make each video. */
  examples: {
    solo: { label: 'Un personaje', prompt: 'Alejandra bailando sobre un pastel de calabaza' },
    duo: { label: 'Dos personajes', prompt: 'Darío burlándose de Jonathan por ganar el lanzamiento de botella' },
  },
  exampleVideoLabel: (prompt: string) => `Una súper celebración de ejemplo: ${prompt}`,
  /** What a phone shows while the TV runs the tour. */
  phone: {
    lookAtTv: 'Mira la TV',
    lookAtTvHint: 'Está mostrando cómo usar esta app, toque a toque.',
  },
};
