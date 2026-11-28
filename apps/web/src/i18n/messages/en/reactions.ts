import type { ReactionKind } from '@playgiving/shared';

/** Each reaction's button label, and the line its character shouts on the TV when the guest types none. */
export const reactions: Record<ReactionKind, { label: string; line: string }> = {
  sad: { label: 'Sad', line: 'Nooo…' },
  cry: { label: 'Crying', line: '*sobbing*' },
  cheer: { label: 'Cheer', line: "Let's gooo!" },
  laugh: { label: 'LOL', line: 'HAHAHA!' },
  flex: { label: 'Flex', line: 'Too easy.' },
  taunt: { label: 'Taunt', line: 'Too slow!' },
  dance: { label: 'Dance', line: 'Watch these moves!' },
  shock: { label: 'Shook', line: 'NO WAY!' },
  love: { label: 'Love', line: 'Love you all!' },
};
