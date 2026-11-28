import type { Catalog } from '../en/index.ts';

/** The phone's list of games and a game's page. */
export const games: Catalog['games'] = {
  title: 'ゲーム',
  noneTitle: 'ゲームはまだありません',
  noneBody: 'ホストがミニゲームをまだ追加していません。',
  filterAll: (count) => `すべてのゲーム（${count}）`,
  filterMine: (count) => `自分のゲーム（${count}）`,
  notInAnyTitle: 'まだどのゲームにも出ません',
  notInAnyBody: '各ゲームの出場者はホストが決めます。あとでまた見るか、すべてのゲームを見てみましょう。',
  hasVideo: '動画あり',
  hasMusic: '音楽あり',
  youPlay: '出場します',
  played: 'プレイ済み',
  notFoundTitle: 'ゲームが見つかりません',
  backToGames: 'ゲーム一覧に戻る',
  allGames: 'すべてのゲーム',
  hostWillExplain: 'このゲームはホストが説明します！',
  whoIsPlaying: '出場メンバー',
  howItWent: '結果',
};
