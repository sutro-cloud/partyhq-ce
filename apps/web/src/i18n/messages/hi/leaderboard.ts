import type { Catalog } from '../en/index.ts';

export const leaderboard: Catalog['leaderboard'] = {
  title: 'लीडरबोर्ड',
  playedOf: (played, total) => `${total} में से ${played} खेले गए`,
  noTeamsTitle: 'अभी कोई टीम नहीं',
  noTeamsBody: 'टीमें चुने जाने के बाद स्कोर यहाँ दिखेंगे।',
  gamesWon: 'जीते हुए गेम',
  wonGame: (game) => `${game} जीता`,
};
