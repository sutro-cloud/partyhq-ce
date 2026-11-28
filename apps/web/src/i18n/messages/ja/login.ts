import type { Catalog } from '../en/index.ts';

/** Signing in: the room, then the guest's name and PIN; and the host's "Open room" landing. */
export const login: Catalog['login'] = {
  whichRoom: 'どのルーム？',
  room: 'ルーム',
  roomHint: 'ルーム名はホストに聞いてください。',
  changeRoom: 'ルームを変更',
  findingRoom: 'ルームを探しています…',
  whoIsPlaying: '参加するのはだれ？',
  pickYourName: '名前を選んでね',
  username: 'ユーザー名',
  pin: 'PIN',
  askHostPin: 'ホストに聞いてください',
  askHostUsernameAndPin: 'ユーザー名とPINはホストに聞いてください',
  checking: '確認中…',
  letsPlay: 'さあ、遊ぼう！',
  sameName: (name, username) => `${name}（${username}）`,
  launch: {
    opening: 'ルームを開いています…',
    missingPass: 'このリンクにはパスがありません。管理サイトからもう一度ルームを開いてください。',
    useLoginInstead: 'PINでログインする',
  },
};
