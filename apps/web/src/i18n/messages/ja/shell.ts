import type { Catalog } from '../en/index.ts';

/** The phone's frame (tabs, log out), the host's navigation, and the TV's start splash. */
export const shell: Catalog['shell'] = {
  tabs: {
    home: 'ホーム',
    games: 'ゲーム',
    scores: 'スコア',
    host: 'ホスト',
    logOut: 'ログアウト',
  },
  mainNav: 'メイン',
  logOutConfirm: {
    title: 'ログアウトしますか？',
    body: '再びログインするには、ユーザー名とPINが必要です。',
    confirm: 'ログアウト',
  },
  hostNav: {
    label: 'ホスト',
    remote: 'リモコン',
    players: '参加者',
    teams: 'チーム',
    games: 'ゲーム',
    settings: '設定',
  },
  tv: {
    start: 'タップしてショーを始めよう',
    startHint: 'タップすると音が出て、全画面になります',
    logOut: 'ログアウト',
  },
};
