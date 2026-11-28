import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: 'Реакции на ТВ',
  shoutPlaceholder: 'Добавь, что прокричать (необязательно)',
  shoutLabel: 'Что прокричать',
  readyIn: (seconds: number) => `Ещё ${seconds} с`,
};
