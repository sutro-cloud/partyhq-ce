import type { Catalog } from '../en/index.ts';

export const login: Catalog['login'] = {
  whichRoom: 'أي غرفة؟',
  room: 'الغرفة',
  roomHint: 'اسأل المضيف عن اسم الغرفة.',
  changeRoom: 'غيّر الغرفة',
  findingRoom: 'جارٍ البحث عن الغرفة…',
  whoIsPlaying: 'من سيلعب؟',
  pickYourName: 'اختر اسمك',
  username: 'اسم المستخدم',
  pin: 'الرمز السري',
  askHostPin: 'اسأل المضيف عن رمزك',
  askHostUsernameAndPin: 'اسأل المضيف عن اسم المستخدم والرمز السري',
  checking: 'جارٍ التحقق…',
  letsPlay: 'هيا نلعب!',
  sameName: (name: string, username: string) => `${name} (${username})`,
  adminPortal: 'تستضيف حفلة؟ افتح بوابة الإدارة',
  launch: {
    opening: 'جارٍ فتح غرفتك…',
    missingPass: 'هذا الرابط ينقصه التصريح. افتح الغرفة من جديد من بوابة الإدارة.',
    useLoginInstead: 'سجّل الدخول بالرمز السري بدلًا من ذلك',
  },
};
