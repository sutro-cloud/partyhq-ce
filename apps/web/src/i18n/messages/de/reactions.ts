import type { ReactionKind } from '@playgiving/shared';

export const reactions: Record<ReactionKind, { label: string; line: string }> = {
  sad: { label: 'Traurig', line: 'Neiiin…' },
  cry: { label: 'Weinen', line: '*schluchz*' },
  cheer: { label: 'Jubeln', line: 'Auf geht’s!' },
  laugh: { label: 'Lachen', line: 'HAHAHA!' },
  flex: { label: 'Angeben', line: 'Viel zu leicht.' },
  taunt: { label: 'Necken', line: 'Viel zu langsam!' },
  dance: { label: 'Tanzen', line: 'Schaut mal, diese Moves!' },
  shock: { label: 'Schock', line: 'NIEMALS!' },
  love: { label: 'Liebe', line: 'Ich hab euch lieb!' },
};
