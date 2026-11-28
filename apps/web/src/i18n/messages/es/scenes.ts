import type { SceneKey } from '@playgiving/shared';

/** The TV animations a game can play, by name and one line about them. */
export const scenes: Record<SceneKey, { label: string; blurb: string }> = {
  race: { label: 'Trote del pavo', blurb: 'Todos corren a toda velocidad hacia la meta.' },
  hop: { label: 'Casa de saltos', blurb: 'Un caos de brincos sin parar.' },
  toss: { label: 'Lluvia de pasteles', blurb: 'Los pasteles vuelan hacia el blanco.' },
  think: { label: 'Reto mental', blurb: 'Gorros de pensar puestos para trivia, mímica y acertijos.' },
  relay: { label: 'Carrera de relevos', blurb: 'Un corredor a la vez lleva la carga y le pasa la estafeta al siguiente compañero.' },
  balance: { label: 'Manos firmes', blurb: 'Las parejas guían una pelota tambaleante por un hilo hacia el vaso.' },
  blow: { label: 'Sopla y resopla', blurb: 'Mejillas infladas, soplidos enormes y papelitos que salen volando.' },
  dance: { label: 'Pista de baile', blurb: 'Luces de discoteca y meneos mientras vuelan las notas adhesivas.' },
  flip: { label: 'Locura de volteretas', blurb: 'Vasos y botellas giran por el aire y aterrizan de pie.' },
  build: { label: 'A construir', blurb: 'Vasos y bloques se apilan en una torre tambaleante.' },
  spotlight: { label: 'Bajo los reflectores', blurb: 'Una persona en el escenario mientras el equipo anima, abuchea y da pistas.' },
};
