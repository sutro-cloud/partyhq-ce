import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: 'Réagis sur la télé',
  shoutPlaceholder: 'Ajoute quelque chose à crier (facultatif)',
  shoutLabel: 'Quelque chose à crier',
  readyIn: (seconds: number) => `Prêt dans ${seconds} s`,
};
