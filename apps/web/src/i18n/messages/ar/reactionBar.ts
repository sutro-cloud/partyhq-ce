import type { Catalog } from '../en/index.ts';

export const reactionBar: Catalog['reactionBar'] = {
  title: 'تفاعل على التلفاز',
  shoutPlaceholder: 'أضف شيئًا لتهتف به (اختياري)',
  shoutLabel: 'شيء لتهتف به',
  readyIn: (seconds: number) => `جاهز بعد ${seconds} ث`,
};
