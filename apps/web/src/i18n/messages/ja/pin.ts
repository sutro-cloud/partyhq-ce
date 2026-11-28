import type { Catalog } from '../en/index.ts';

/** Changing your own PIN from Home. */
export const pin: Catalog['pin'] = {
  change: 'PINを変更',
  changed: 'PINを変更しました',
  current: '現在のPIN',
  new: '新しいPIN',
  newHint: '4〜6桁の数字。',
  newAgain: '新しいPIN（確認）',
  mismatch: '新しいPINが一致しません。',
  aftermath: 'この端末はログインしたままです。同じアカウントでログインしている他の端末はログアウトされます。忘れたときは、ホストが新しいPINを設定できます。',
};
