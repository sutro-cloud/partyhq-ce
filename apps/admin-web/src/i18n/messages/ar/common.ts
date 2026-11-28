import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('ar');

export const common: Catalog['common'] = {
  pageTitle: 'The Hunger Games · مقر المضيف',
  hostHq: 'مقر المضيف',
  tryAgain: 'حاول مرة أخرى',
  save: 'حفظ',
  warmingUp: 'جارٍ تسخين الفرن…',
  language: 'اللغة',
  allRooms: 'كل الغرف',
  backToRooms: 'العودة إلى غرفك',
  roomName: 'اسم الغرفة',
  displayName: 'الاسم الظاهر',
  username: 'اسم المستخدم',
  players: (n: number) =>
    plural(n, { zero: 'بلا لاعبين', one: 'لاعب واحد', two: 'لاعبان', few: '# لاعبين', many: '# لاعبًا', other: '# لاعب' }),
  teams: (n: number) =>
    plural(n, { zero: 'بلا فرق', one: 'فريق واحد', two: 'فريقان', few: '# فرق', many: '# فريقًا', other: '# فريق' }),
  games: (n: number) =>
    plural(n, { zero: 'بلا ألعاب', one: 'لعبة واحدة', two: 'لعبتان', few: '# ألعاب', many: '# لعبة', other: '# لعبة' }),
};
