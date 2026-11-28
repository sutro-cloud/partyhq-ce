import type { Catalog } from '../en/index.ts';

export const reactions: Catalog['reactions'] = {
  sad: { label: 'Triste', line: 'Noooon…' },
  cry: { label: 'Larmes', line: '*sanglots*' },
  cheer: { label: 'Hourra', line: 'Allez, on y va !' },
  laugh: { label: 'MDR', line: 'HAHAHA !' },
  flex: { label: 'Muscles', line: 'Trop facile.' },
  taunt: { label: 'Taquiner', line: 'Trop lent !' },
  dance: { label: 'Danser', line: 'Regardez-moi ça !' },
  shock: { label: 'Choc', line: 'C’EST PAS VRAI !' },
  love: { label: 'Amour', line: 'Je vous aime tous !' },
};
