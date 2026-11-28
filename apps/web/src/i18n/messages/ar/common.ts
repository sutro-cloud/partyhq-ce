import type { Catalog } from '../en/index.ts';
import { pluralizer } from '../../plural.ts';

const plural = pluralizer('ar');
const PLACES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

export const common: Catalog['common'] = {
  host: 'المضيف',
  jumpTo: 'انتقل إلى',
  appName: 'PlayGiving',
  save: 'حفظ',
  saving: 'جارٍ الحفظ…',
  cancel: 'إلغاء',
  close: 'إغلاق',
  delete: 'حذف',
  done: 'تم',
  edit: 'تعديل',
  back: 'رجوع',
  next: 'التالي',
  tryAgain: 'حاول مرة أخرى',
  loading: 'جارٍ التحميل…',
  tuningIn: 'جارٍ الاتصال…',
  yes: 'نعم',
  no: 'لا',
  on: 'مفعّل',
  off: 'متوقف',
  backToLobby: 'العودة إلى الصالة',
  ordinal: (n: number) => `المركز ${PLACES[n - 1] ?? n}`,
  points: (n: number) =>
    plural(n, { zero: '# نقطة', one: 'نقطة واحدة', two: 'نقطتان', few: '# نقاط', many: '# نقطة', other: '# نقطة' }),
  duration: (seconds: number) => {
    if (seconds < 60) return `${seconds} ث`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes} د ${rest} ث` : `${minutes} د`;
  },
  players: (n: number) =>
    plural(n, { zero: 'بلا لاعبين', one: 'لاعب واحد', two: 'لاعبان', few: '# لاعبين', many: '# لاعبًا', other: '# لاعب' }),
  teams: (n: number) =>
    plural(n, { zero: 'بلا فرق', one: 'فريق واحد', two: 'فريقان', few: '# فرق', many: '# فريقًا', other: '# فريق' }),
  games: (n: number) =>
    plural(n, { zero: 'بلا ألعاب', one: 'لعبة واحدة', two: 'لعبتان', few: '# ألعاب', many: '# لعبة', other: '# لعبة' }),
  language: {
    label: 'اللغة',
    followRoom: (name: string) => `لغة الغرفة (${name})`,
  },
  errors: {
    unreachable: 'تعذّر الوصول إلى خادم الحفلة. تحقّق من شبكة Wi-Fi.',
    generic: 'حدث خطأ ما.',
    status: (status: number) => `حدث خطأ ما (${status}).`,
    contractDrift: 'أرسل الخادم ردًا غير متوقع. أعد تحميل الصفحة.',
  },
};
