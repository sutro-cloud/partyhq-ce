import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** Making a room. */
export const newRoom: Catalog['newRoom'] = {
  title: '新しいルーム',
  nameHint: 'ゲストが参加するときに入力します。英字、数字、ドット、ダッシュが使えます。',
  checking: '確認中…',
  nameFree: (name) => `${name}は使えます`,
  suggestName: '名前を提案してもらう',
  youTitle: 'ルームでのあなた',
  youBody: 'あなたはホストです。スマホやテレビから、ルーム名、ユーザー名、このルームのPINでサインインします。',
  usernameHint: 'どのルームでも同じです',
  pin: 'PIN',
  pinHint: '4〜6桁の数字',
  makingRoom: 'テーブルを準備中…',
  makeRoom: 'ルームを作る',
};
