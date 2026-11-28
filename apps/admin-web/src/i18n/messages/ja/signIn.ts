import type { Catalog } from '../en/index.ts';

/** The sign-in page. */
export const signIn: Catalog['signIn'] = {
  problems: {
    notAllowed: 'このGoogleアカウントは、このサイトの招待リストにありません。運営している人に、メールアドレスを追加してもらってください。',
    cancelled: 'サインインがキャンセルされました。もう一度試してみてください。',
    failed: 'Googleでのサインインが完了しませんでした。もう一度お試しください。',
    unconfigured: 'このサーバーでは、Googleサインインがまだ設定されていません。',
  },
  nothingSetUp: 'このサーバーでは、サインイン方法がまだ設定されていません。docs/google-oauth.mdを見てください。',
  heading: '自分のパーティを開こう',
  intro: 'ルームを作って、みんなをスマホにつないで、テレビからショーを進めましょう。',
  signIn: 'サインイン',
  createAccount: 'アカウントを作成',
  email: 'メールアドレス',
  password: 'パスワード',
  passwordHint: '8文字以上。',
  or: 'または',
  withGoogle: 'Googleでサインイン',
};
