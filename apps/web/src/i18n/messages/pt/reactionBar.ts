import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: 'Reaja na TV',
  shoutPlaceholder: 'Escreva algo para gritar (opcional)',
  shoutLabel: 'Algo para gritar',
  readyIn: (seconds) => `Pronto em ${seconds}s`,
};
