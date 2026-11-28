import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const newRoom: Catalog['newRoom'] = {
  title: 'غرفة جديدة',
  nameHint: 'يكتبه الضيوف للانضمام. حروف وأرقام ونقاط وشرطات.',
  checking: 'جارٍ التحقق…',
  nameFree: (name: string) => `${name} متاح`,
  suggestName: 'اقترح اسمًا',
  youTitle: 'أنت، في الغرفة',
  youBody: 'أنت المضيف. سجّل الدخول من هاتفك أو من التلفاز باسم الغرفة واسم المستخدم والرمز السري لهذه الغرفة.',
  usernameHint: 'هو نفسه في كل غرفة',
  pin: 'الرمز السري',
  pinHint: 'من 4 إلى 6 أرقام',
  makingRoom: 'جارٍ تجهيز المائدة…',
  makeRoom: 'اصنع الغرفة',
};
