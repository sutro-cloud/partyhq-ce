import type { Catalog } from '../en/index.ts';

/** Each reaction's button label, and the line its character shouts on the TV when the guest types none. */
export const reactions: Catalog['reactions'] = {
  sad: { label: '悲しい', line: 'そんなぁ…' },
  cry: { label: '泣く', line: 'うえーん…' },
  cheer: { label: '応援', line: 'いくぞー！' },
  laugh: { label: '大笑い', line: 'あははは！' },
  flex: { label: '余裕', line: '楽勝だね。' },
  taunt: { label: 'あおる', line: '遅いよ〜！' },
  dance: { label: 'ダンス', line: 'このステップを見て！' },
  shock: { label: '衝撃', line: 'うそでしょ！？' },
  love: { label: '大好き', line: 'みんな大好き！' },
};
