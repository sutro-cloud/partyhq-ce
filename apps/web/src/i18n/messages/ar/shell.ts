import type { Catalog } from '../en/index.ts';

export const shell: Catalog['shell'] = {
  tabs: {
    home: 'الرئيسية',
    games: 'الألعاب',
    scores: 'النتائج',
    host: 'المضيف',
    logOut: 'خروج',
  },
  mainNav: 'الرئيسية',
  logOutConfirm: {
    title: 'تسجيل الخروج؟',
    body: 'ستحتاج إلى اسم المستخدم والرمز السري للعودة.',
    confirm: 'تسجيل الخروج',
  },
  hostNav: {
    label: 'المضيف',
    remote: 'جهاز التحكم',
    players: 'اللاعبون',
    teams: 'الفرق',
    games: 'الألعاب',
    settings: 'الإعدادات',
  },
  tv: {
    start: 'المس الشاشة لبدء العرض',
    startHint: 'لمسة واحدة تشغّل الصوت وتملأ الشاشة',
    logOut: 'تسجيل الخروج',
  },
};
