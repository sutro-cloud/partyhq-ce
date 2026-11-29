import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The list of the host's rooms, and the buttons each room card shares with its own page. */
export const rooms: Catalog['rooms'] = {
  title: 'あなたのルーム',
  newRoom: '新しいルーム',
  finding: 'ルームを探しています…',
  emptyTitle: 'ルームはまだありません',
  emptyBody: 'ルームはひとつのパーティで、プレイヤー、チーム、ゲーム、スコアが入っています。ルームを作って、みんなに名前を伝えましょう。',
  makeFirst: '最初のルームを作る',
  demoRoom: 'デモルームを試す',
  makingDemo: 'デモを準備中…',
  demoHint: 'デモルームも試せます：架空のプレイヤーの3チームと、すぐ遊べる10個のゲーム。PINはすべて1234です。',
  madeOn: (date) => `${date}に作成`,
  manage: '管理',
  guestsJoin: 'ゲストは {url} でルーム {room} に参加します',
  gamesPlayed: (n) => `${n}ゲーム終了`,
  openTv: 'テレビを開く',
  openGameRoom: 'ゲームルームを開く',
};
