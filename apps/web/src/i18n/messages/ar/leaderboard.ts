import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'لوحة الصدارة',
  playedOf: (played: number, total: number) => `لُعب ${played} من ${total}`,
  noTeamsTitle: 'لا فرق بعد',
  noTeamsBody: 'تظهر النتائج بعد اختيار الفرق.',
  gamesWon: 'الألعاب الفائزة',
  wonGame: (game: string) => `فاز في ${game}`,
};
