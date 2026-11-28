import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

export const room: Catalog['room'] = {
  startParty: 'ابدأ الحفلة',
  openWithHost: 'يفتح كل زر تبويبًا جديدًا مسجّلًا الدخول باسم {host}. على جهاز آخر، افتح {url} وسجّل الدخول بالغرفة {room} واسم المستخدم {username} ورمزك السري.',
  openWithoutHost: 'يفتح كل زر تبويبًا جديدًا مسجّلًا الدخول بصفة المضيف. على جهاز آخر، افتح {url} وسجّل الدخول بالغرفة {room} ورمزك السري.',
  guestsOpen: 'يفتح الضيوف {url} ويكتبون اسم الغرفة {room}.',
  copyInvite: 'انسخ الدعوة',
  copied: 'تم النسخ!',
  invite: (url: string, room: string) => `انضم إلى الحفلة على ${url}: الغرفة ${room}`,
  renameHint: 'يكتبه الضيوف للانضمام. تغيير الاسم لا يُخرج أحدًا، لكن أخبرهم بالاسم الجديد.',
  newPin: 'رمز سري جديد للمضيف',
  newPinHint: 'تغييره يُخرج المضيف من كل الهواتف والتلفازات.',
  pinPlaceholder: 'من 4 إلى 6 أرقام',
  pinChanged: 'تم تغيير الرمز السري.',
  deleteTitle: 'احذف هذه الغرفة',
  deleteBody: 'يُحذف لاعبوها وفرقها وألعابها ونتائجها وصورها وصورها الرمزية نهائيًا، ويُسجَّل خروج كل من فيها.',
  deleteRoom: 'حذف الغرفة',
  confirmDelete: (name: string) => `حذف ${name}؟`,
  cannotUndo: 'لا يمكن التراجع عن هذا.',
};
