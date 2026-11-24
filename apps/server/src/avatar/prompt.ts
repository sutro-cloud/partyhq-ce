import { REACTIONS, type ReactionKind } from '@playgiving/shared';

/** The art direction every character shares. AVATAR_PROMPT in .env replaces it. */
export const DEFAULT_AVATAR_STYLE = [
  'An original, cheerful stylized cartoon game-character portrait of the person in the photo, like a 3D animated movie character, clearly not photorealistic.',
  'Chunky 3D toy-like style: big expressive eyes, soft rounded shapes, thick clean outlines, bright saturated colors, glossy finish.',
  'Head and shoulders, centered and facing the viewer, filling about two thirds of the frame height.',
  'No hands, arms, or props anywhere in the frame.',
  'Give them a cozy autumn-leaf scarf.',
  'No text, letters, logos, or watermarks.',
].join(' ');

/** Always sent, whatever the style says: screens paint the team's colour behind every character. */
const BACKGROUND = 'Fully transparent background: nothing behind the character, no color, no scenery, no shadow.';

/** Always sent: the AI must take the person's identity from their photo alone. */
const LIKENESS = [
  'The first image is a photo of the person to draw. Their identity comes only from this photo.',
  'Copy from the photo exactly: face shape, hairstyle, hair length, hair color, skin tone, facial hair, age, and whether they wear glasses. If the photo shows no glasses, draw no glasses.',
].join(' ');

/** The reference is a real guest's avatar, so without this the AI hands everyone that guest's face. */
const REFERENCE = [
  'The second image shows a DIFFERENT person and is only an art-style sample for every character in this game.',
  'Copy only its rendering style: outline weight, shading, color palette, proportions, and framing. Match its cartoon look closely so every character fits the same cast.',
  'Do not copy its background: this background stays transparent.',
  "Never copy that person's face, hairstyle, glasses, or facial hair.",
].join(' ');

const MOTION = [
  'Animate it as a short looping GIF where only the face moves: the character blinks, raises their eyebrows, and breaks into a big cheeky grin, then returns to the exact starting expression.',
  'No hands, arms, waving, gestures, or props in any frame. The head and shoulders stay still apart from a tiny bob.',
  'Smooth loop. The camera does not move. The character stays the same size and position in every frame.',
].join(' ');

/** A reaction redraws a finished avatar, so everything but the expression must stay put. */
function reactionPrompt(kind: ReactionKind, animated: boolean): string {
  return [
    'The image is a cartoon game character. Redraw this exact character: the same face, hair, eye color, skin tone, glasses or no glasses, outfit, scarf, art style, and framing.',
    BACKGROUND,
    animated
      ? `Animate it as a short looping GIF of the character's face ${REACTIONS[kind].face}. Start and end on the same frame.`
      : `Show the character's face ${REACTIONS[kind].face}.`,
    'Only the face and head move. No hands, arms, gestures, props, text, or emoji in any frame.',
    'The camera does not move. The character stays the same size and position in every frame.',
  ].join('\n\n');
}

/** `instructions` is the host's or guest's fix for one avatar, such as "Her eyes are green". */
export type PromptInput = { style: string; withReference: boolean; reaction?: ReactionKind; animated: boolean; instructions?: string };

export function buildAvatarPrompt({ style, withReference, reaction, animated, instructions }: PromptInput): string {
  if (reaction) return reactionPrompt(reaction, animated);
  const extra = instructions ? `Also follow these instructions about this person: ${instructions}` : null;
  return [style, BACKGROUND, LIKENESS, extra, withReference ? REFERENCE : null, animated ? MOTION : null].filter(Boolean).join('\n\n');
}

/** A theme logo: one mascot or emblem in the same chunky cartoon style as the avatars, no lettering. */
export function buildLogoPrompt(description: string): string {
  return [
    `A bold cartoon mascot logo for a family party game show with this theme: ${description}.`,
    'One funny, characterful mascot or emblem, centered, filling most of the frame, full body if it is a character.',
    'Chunky 3D toy-like style, thick clean dark outlines, bright saturated colors that capture the theme, glossy finish.',
    'Transparent or plain flat white background with nothing else in the scene. No text, letters, logos, or watermarks.',
  ].join(' ');
}
