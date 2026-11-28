import type { Catalog } from '../en/index.ts';

/** The phone's way to react on the TV. */
export const reactionBar: Catalog['reactionBar'] = {
  title: 'Reacciona en la TV',
  shoutPlaceholder: 'Agrega algo para gritar (opcional)',
  shoutLabel: 'Algo para gritar',
  readyIn: (seconds: number) => `Listo en ${seconds} s`,
};
