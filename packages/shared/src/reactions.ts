import { z } from 'zod';
import { PlayerId } from './ids.ts';

export const REACTION_KEYS = ['sad', 'cry', 'cheer', 'laugh', 'flex', 'taunt', 'dance', 'shock', 'love'] as const;
export const ReactionKind = z.enum(REACTION_KEYS);
export type ReactionKind = z.infer<typeof ReactionKind>;

/** How a character acts a reaction out, on the TV overlay and in a game scene alike. */
export type ReactionMove = 'hop' | 'spin' | 'shake' | 'dance' | 'droop';

/** A reaction's look and motion; its button label and default line are in each language's catalog (`reactions`). */
type ReactionInfo = {
  emoji: string;
  move: ReactionMove;
  /** What the player's own reaction GIF shows. The AI animates only the face, so this never mentions hands. */
  face: string;
};

export const REACTIONS: Record<ReactionKind, ReactionInfo> = {
  sad: { emoji: '😢', move: 'droop', face: 'sad: lower lip pouting and trembling, eyebrows tilted up in the middle, droopy eyes, a slow disappointed sigh' },
  cry: { emoji: '😭', move: 'droop', face: 'crying hard: eyes squeezed shut, big cartoon tears streaming down both cheeks, mouth open in a wail' },
  cheer: { emoji: '🎉', move: 'hop', face: 'cheering: mouth wide open shouting with joy, eyes bright, eyebrows raised high' },
  laugh: { emoji: '😂', move: 'shake', face: 'laughing out loud: head tipped back, eyes squeezed shut, mouth wide open, shoulders shaking' },
  flex: { emoji: '💪', move: 'hop', face: 'smug and confident: one eyebrow raised, a cocky smirk, a slow wink' },
  taunt: { emoji: '😜', move: 'spin', face: 'teasing: tongue sticking out, one eye winking, a cheeky grin' },
  dance: { emoji: '🕺', move: 'dance', face: 'grooving to music: head bobbing side to side on the beat, eyes half closed, a big happy grin' },
  shock: { emoji: '😱', move: 'shake', face: 'shocked: jaw dropped wide open, eyes huge, eyebrows shooting up' },
  love: { emoji: '😍', move: 'spin', face: 'in love: eyes turning into hearts, rosy blushing cheeks, a dreamy smile' },
};

export const REACTION_TEXT_MAX = 40;

export const ReactionBody = z.object({ kind: ReactionKind, text: z.string().trim().max(REACTION_TEXT_MAX).optional() });

/** A reaction is a one-off event broadcast to every screen; the server never stores it. */
export const Reaction = z.object({ id: z.string(), playerId: PlayerId, kind: ReactionKind, text: z.string().nullable(), at: z.number() });
export type Reaction = z.infer<typeof Reaction>;
