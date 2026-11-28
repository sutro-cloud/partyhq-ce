import type { Catalog } from '../en/index.ts';

export const games: Catalog['games'] = {
  title: 'الألعاب',
  noneTitle: 'لا ألعاب بعد',
  noneBody: 'لم يضف المضيف أي لعبة صغيرة.',
  filterAll: (count: number) => `كل الألعاب (${count})`,
  filterMine: (count: number) => `ألعابي (${count})`,
  notInAnyTitle: 'لست في أي لعبة بعد',
  notInAnyBody: 'المضيف هو من يختار من يلعب كل لعبة. عد لاحقًا، أو تصفّح كل الألعاب.',
  hasVideo: 'فيها فيديو',
  hasMusic: 'فيها موسيقى',
  youPlay: 'تلعب',
  played: 'لُعبت',
  notFoundTitle: 'اللعبة غير موجودة',
  backToGames: 'العودة إلى الألعاب',
  allGames: 'كل الألعاب',
  hostWillExplain: 'سيشرح المضيف هذه اللعبة!',
  whoIsPlaying: 'من يلعب',
  howItWent: 'كيف جرت',
};
