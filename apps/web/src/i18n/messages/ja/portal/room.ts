import type { PortalCatalog as Catalog } from '../../en/portal/index.ts';

/** One room's page: opening it, renaming it, changing the host PIN, deleting it. */
export const room: Catalog['room'] = {
  startParty: 'パーティを始める',
  openWithHost:
    '各ボタンは、{host}としてサインインした新しいタブで開きます。別の端末では、{url}を開き、ルーム {room}、ユーザー名 {username}、PINでサインインしてください。',
  openWithoutHost: '各ボタンは、ホストとしてサインインした新しいタブで開きます。別の端末では、{url}を開き、ルーム {room} とPINでサインインしてください。',
  guestsOpen: 'ゲストは {url} を開いて、ルーム {room} を入力します。',
  copyInvite: '招待をコピー',
  copied: 'コピーしました！',
  invite: (url, room) => `パーティに参加しよう：${url} ルーム：${room}`,
  renameHint: 'ゲストが参加するときに入力する名前です。名前を変えてもだれもサインアウトされませんが、新しい名前を伝えてください。',
  newPin: '新しいホストPIN',
  newPinHint: '変更すると、すべてのスマホとテレビでホストがサインアウトされます。',
  pinPlaceholder: '4〜6桁の数字',
  pinChanged: 'PINを変更しました。',
  deleteTitle: 'このルームを削除',
  deleteBody: 'プレイヤー、チーム、ゲーム、スコア、写真、アバターが完全に消え、ルームにいる全員がサインアウトされます。',
  deleteRoom: 'ルームを削除',
  confirmDelete: (name) => `${name}を削除しますか？`,
  cannotUndo: '元には戻せません。',
};
