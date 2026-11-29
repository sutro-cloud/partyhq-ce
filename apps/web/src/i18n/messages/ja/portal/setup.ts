import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** The wizard a fresh install opens with: the admin account first, then the AI keys. */
export const setup: Catalog['setup'] = {
  welcome: 'パーティへようこそ！',
  intro: 'このアプリにはまだ管理者がいません。管理者を設定しましょう。ルームを作り、パーティのホストを務め、AIキーを管理します。',
  step: (n, of) => `ステップ ${n} / ${of}`,
  youTitle: 'あなたは誰ですか？',
  youBody:
    'あなたは自分で作るすべてのルームのホストなので、自分もプレイします。ゲストにはテレビであなたの表示名が見えます。ここへのサインインも、スマホやテレビでのゲームへの参加も、ユーザー名で行います。',
  usernameHint: 'あなただけのもので、あとから変更できません。',
  confirmPassword: 'パスワード（確認）',
  passwordsDiffer: '2つのパスワードが一致しません。',
  next: '次へ',
  back: '戻る',
  keysTitle: 'AIキー',
  keysBody: 'AI機能をオンにするキーです。どちらも任意で、いつでも「AIキー」から追加や変更ができます。',
  finishing: 'テーブルを準備中…',
  finish: 'セットアップを完了',
  skipKeys: 'キーなしで完了',
};
