import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: '在电视上表态',
  shoutPlaceholder: '加一句想喊的话（可选）',
  shoutLabel: '想喊的话',
  readyIn: (seconds: number) => `${seconds}秒后可用`,
};
