import type { Catalog } from '../en/index.ts';

/** The phone's way to react on the TV. */
export const reactionBar: Catalog['reactionBar'] = {
  title: 'テレビでリアクション',
  shoutPlaceholder: '叫ぶ言葉を入力（任意）',
  shoutLabel: '叫ぶ言葉',
  readyIn: (seconds) => `あと${seconds}秒`,
};
