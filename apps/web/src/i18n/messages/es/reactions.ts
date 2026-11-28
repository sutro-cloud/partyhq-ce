import type { ReactionKind } from '@playgiving/shared';

/** Each reaction's button label, and the line its character shouts on the TV when the guest types none. */
export const reactions: Record<ReactionKind, { label: string; line: string }> = {
  sad: { label: 'Triste', line: 'Noooo…' },
  cry: { label: 'Llanto', line: '*sollozando*' },
  cheer: { label: 'Ánimo', line: '¡Vamooos!' },
  laugh: { label: 'LOL', line: '¡JAJAJA!' },
  flex: { label: 'Presumir', line: '¡Muy fácil!' },
  taunt: { label: 'Burla', line: '¡Muy lento!' },
  dance: { label: 'Bailar', line: '¡Miren estos pasos!' },
  shock: { label: 'Impacto', line: '¡NO PUEDE SER!' },
  love: { label: 'Amor', line: '¡Los quiero mucho!' },
};
