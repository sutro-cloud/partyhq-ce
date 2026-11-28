import type { Catalog } from '../en/index.ts';

export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'حساب Google هذا ليس في قائمة الضيوف لهذا الموقع. اطلب ممن يديره إضافة بريدك الإلكتروني.',
    cancelled: 'أُلغي تسجيل الدخول. جرّب مرة أخرى.',
    failed: 'لم يكتمل تسجيل الدخول عبر Google. حاول مرة أخرى.',
    unconfigured: 'تسجيل الدخول عبر Google غير مفعّل على هذا الخادم بعد.',
  },
  nothingSetUp: 'لا توجد طريقة لتسجيل الدخول مفعّلة على هذا الخادم بعد. راجع docs/google-oauth.md.',
  heading: 'أدِر حفلتك بنفسك',
  intro: 'اصنع غرفة، واجمع الجميع على هواتفهم، وأدِر العرض من التلفاز.',
  signIn: 'تسجيل الدخول',
  createAccount: 'إنشاء حساب',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  passwordHint: '8 أحرف على الأقل.',
  or: 'أو',
  withGoogle: 'تسجيل الدخول عبر Google',
};
