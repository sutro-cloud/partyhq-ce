import type { ReactionKind } from '@playgiving/shared';
import type { Catalog } from '../en/index.ts';

export const reactions: Catalog['reactions'] = {
  sad: { label: 'उदास', line: 'नहीं…' },
  cry: { label: 'रोना', line: '*सिसकियाँ*' },
  cheer: { label: 'जयकारा', line: 'चलो चलो!' },
  laugh: { label: 'हाहा', line: 'हाहाहा!' },
  flex: { label: 'रौब', line: 'बाएँ हाथ का खेल!' },
  taunt: { label: 'चिढ़ाना', line: 'बहुत धीमे!' },
  dance: { label: 'डांस', line: 'ये स्टेप तो देखो!' },
  shock: { label: 'हैरान', line: 'नामुमकिन!' },
  love: { label: 'प्यार', line: 'आप सब से प्यार!' },
} satisfies Record<ReactionKind, { label: string; line: string }>;
