import type { Catalog } from '../en/index.ts';

/** The phone's scores page. */
export const leaderboard: Catalog['leaderboard'] = {
  title: 'リーダーボード',
  playedOf: (played, total) => `${total}ゲーム中${played}ゲーム終了`,
  noTeamsTitle: 'チームはまだありません',
  noTeamsBody: 'チームが決まるとスコアが表示されます。',
  gamesWon: '勝ったゲーム',
  wonGame: (game) => `${game}で優勝`,
};
