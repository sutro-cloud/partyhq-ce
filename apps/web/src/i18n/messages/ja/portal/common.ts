import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** Words every page uses. Add here only what is truly generic; a page's own wording lives in its namespace. */
export const common: Catalog['common'] = {
  pageTitle: 'Party HQ · 管理ポータル',
  hostHq: '管理ポータル',
  tryAgain: 'もう一度',
  save: '保存',
  warmingUp: 'オーブンを温めています…',
  language: '言語',
  allRooms: 'すべてのルーム',
  backToRooms: 'ルーム一覧に戻る',
  roomName: 'ルーム名',
  displayName: '表示名',
  username: 'ユーザー名',
  players: (n) => `${n}人`,
  teams: (n) => `${n}チーム`,
  games: (n) => `${n}ゲーム`,
};
