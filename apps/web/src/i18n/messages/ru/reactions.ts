import type { Catalog } from '../en/index.ts';

export const reactions: Catalog['reactions'] = {
  sad: { label: 'Грусть', line: 'Неееет…' },
  cry: { label: 'Слёзы', line: '*рыдает*' },
  cheer: { label: 'Ура', line: 'Погнали!' },
  laugh: { label: 'Ха-ха', line: 'ХАХАХА!' },
  flex: { label: 'Хвастовство', line: 'Слишком легко.' },
  taunt: { label: 'Дразнилка', line: 'Слишком медленно!' },
  dance: { label: 'Танец', line: 'Смотрите, как я умею!' },
  shock: { label: 'Шок', line: 'НЕ МОЖЕТ БЫТЬ!' },
  love: { label: 'Любовь', line: 'Люблю вас всех!' },
};
