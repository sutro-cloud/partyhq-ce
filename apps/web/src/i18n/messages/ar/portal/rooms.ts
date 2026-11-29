import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const rooms: Catalog['rooms'] = {
  title: 'غرفك',
  newRoom: 'غرفة جديدة',
  finding: 'جارٍ البحث عن غرفك…',
  emptyTitle: 'لا غرف بعد',
  emptyBody: 'الغرفة هي حفلة واحدة: لاعبوها وفرقها وألعابها ونتائجها. اصنع واحدة، ثم أرسل اسمها للجميع.',
  makeFirst: 'اصنع أول غرفة لك',
  demoRoom: 'جرّب غرفة تجريبية',
  makingDemo: 'جارٍ تجهيز العرض التجريبي…',
  demoHint: 'أو جرّب غرفة تجريبية: ثلاثة فرق من لاعبين وهميين وعشر ألعاب جاهزة للعب. رمز PIN للجميع هو 1234.',
  madeOn: (date: string) => `أُنشئت في ${date}`,
  manage: 'إدارة',
  guestsJoin: 'ينضم الضيوف عبر {url} بالغرفة {room}',
  gamesPlayed: (n: number) => `لُعب ${n}`,
  openTv: 'افتح التلفاز',
  openGameRoom: 'افتح غرفة اللعب',
};
