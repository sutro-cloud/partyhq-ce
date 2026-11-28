import type { Catalog } from '../en/index.ts';

export const home: Catalog['home'] = {
  live: 'مباشر',
  offline: 'غير متصل',
  reconnecting: 'جارٍ إعادة الاتصال',
  editCharacter: 'عدّل شخصيتك',
  characterTitle: 'شخصيتك',
  makeCharacter: 'اصنع شخصيتك',
  noTeamYet: 'بلا فريق بعد',
  knockedOut: (game: string) => `خرجت من ${game}`,
  playingNow: (game: string) => `حان دورك في ${game}!`,
  sittingOut: (game: string) => `أنت خارج ${game}`,
  standing: (place: string, points: string) => `${place} · ${points}`,
  standings: 'الترتيب',
  noTeamsTitle: 'لا فرق بعد',
  noTeamsBody: 'المضيف ما زال يختار الفرق.',
  happeningNow: 'يحدث الآن',
  myTeam: 'فريقي',
  mySettings: 'إعداداتي',
  you: 'أنت',
};
