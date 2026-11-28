import type { Catalog } from '../en/index.ts';

/** Words every screen uses. Add here only what is truly generic; a feature's own wording lives in its namespace. */
export const common: Catalog['common'] = {
  host: 'ホスト',
  jumpTo: '移動先',
  appName: 'PlayGiving',
  save: '保存',
  saving: '保存中…',
  cancel: 'キャンセル',
  close: '閉じる',
  delete: '削除',
  done: '完了',
  edit: '編集',
  back: '戻る',
  next: '次へ',
  tryAgain: 'もう一度',
  loading: '読み込み中…',
  tuningIn: '接続中…',
  yes: 'はい',
  no: 'いいえ',
  on: 'オン',
  off: 'オフ',
  backToLobby: 'ロビーに戻る',
  ordinal: (n) => `${n}位`,
  points: (n) => `${n}点`,
  duration: (seconds) => {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return rest ? `${minutes}分${rest}秒` : `${minutes}分`;
  },
  players: (n) => `${n}人`,
  teams: (n) => `${n}チーム`,
  games: (n) => `${n}ゲーム`,
  language: {
    label: '言語',
    followRoom: (name) => `ルームの言語（${name}）`,
  },
  errors: {
    unreachable: 'パーティサーバーにつながりません。Wi-Fiを確認してください。',
    generic: '問題が起きました。',
    status: (status) => `問題が起きました（${status}）。`,
    contractDrift: 'サーバーから想定外の返事が届きました。ページを読み込み直してください。',
  },
};
