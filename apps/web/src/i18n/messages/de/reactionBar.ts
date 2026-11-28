import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: 'Reagiere auf dem TV',
  shoutPlaceholder: 'Was soll er rufen? (optional)',
  shoutLabel: 'Ein Ruf',
  readyIn: (seconds) => `Bereit in ${seconds} s`,
};
