import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'أهلًا بك في الحفلة!',
  intro: 'لا أحد يدير هذا التطبيق بعد. أعدّ مديره: ستنشئ الغرف، وتستضيف الحفلات، وتحتفظ بمفاتيح الذكاء الاصطناعي.',
  step: (n, of) => `الخطوة ${n} من ${of}`,
  youTitle: 'من أنت؟',
  youBody:
    'أنت المضيف في كل غرفة تنشئها، فتلعب أنت أيضًا. يرى الضيوف اسم العرض الخاص بك على التلفاز. تسجّل الدخول هنا، وإلى اللعبة على هاتفك أو التلفاز، باسم المستخدم.',
  usernameHint: 'لك وحدك، ولا يمكن تغييره لاحقًا.',
  confirmPassword: 'كلمة المرور مرة أخرى',
  passwordsDiffer: 'كلمتا المرور غير متطابقتين.',
  next: 'التالي',
  back: 'رجوع',
  keysTitle: 'مفاتيح الذكاء الاصطناعي',
  keysBody: 'هي التي تشغّل ميزات الذكاء الاصطناعي. كلاهما اختياري، ويمكنك إضافتهما أو تغييرهما في أي وقت ضمن «مفاتيح الذكاء الاصطناعي».',
  finishing: 'نجهّز المائدة…',
  finish: 'إنهاء الإعداد',
  skipKeys: 'إنهاء بدون مفاتيح',
};
