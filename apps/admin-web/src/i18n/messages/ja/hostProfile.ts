import type { Catalog } from '../en/index.ts';

/** Asked once, before the account's first room: who the host is in every room they make. */
export const hostProfile: Catalog['hostProfile'] = {
  title: 'まずは、パーティでのあなたについて教えてください',
  body: '作るルームではどれもあなたがホストで、自分も遊びます。ゲストには、テレビとスコアボードであなたの表示名が見えます。スマホやテレビからゲームにサインインするときは、ユーザー名、ルーム名、ルームのPINを使います。',
  usernameHint: 'あなただけのもので、どのルームでも同じです。あとから変更できません。',
  next: '次へ：ルームを作る',
};
