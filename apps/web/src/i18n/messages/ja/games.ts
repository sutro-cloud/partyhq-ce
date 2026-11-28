import type { Catalog } from '../en/index.ts';

/** The phone's list of games and a game's page. */
export const games: Catalog['games'] = {
  playedSection: '遊び終わったゲーム',
  viewLabel: 'ゲームの表示方法',
  viewList: 'リスト',
  viewGrid: '誰が出る？',
  grid: {
    hint: 'ゲームや顔をタップすると名前が出ます。',
    viewDetails: '詳細を見る',
    all: '全員',
    wholeTeam: (team: string) => `${team}は全員出場`,
    nobody: (team: string) => `${team}からは出場なし`,
  },
  title: 'ゲーム',
  noneTitle: 'ゲームはまだありません',
  noneBody: 'ホストがミニゲームをまだ追加していません。',
  filterAll: (count) => `すべてのゲーム（${count}）`,
  filterMine: (count) => `自分のゲーム（${count}）`,
  notInAnyTitle: 'まだどのゲームにも出ません',
  notInAnyBody: '各ゲームの出場者はホストが決めます。あとでまた見るか、すべてのゲームを見てみましょう。',
  youPlay: '出場します',
  played: 'プレイ済み',
  notFoundTitle: 'ゲームが見つかりません',
  backToGames: 'ゲーム一覧に戻る',
  allGames: 'すべてのゲーム',
  hostWillExplain: 'このゲームはホストが説明します！',
  whoIsPlaying: '出場メンバー',
  howItWent: '結果',
};
