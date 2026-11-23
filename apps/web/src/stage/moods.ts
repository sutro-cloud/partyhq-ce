import type { Player, ReactionKind } from '@playgiving/shared';

/** How a team's characters feel about where they stand: their plain avatar, or one of their reaction faces. */
export type Mood = 'happy' | Extract<ReactionKind, 'cheer' | 'flex' | 'sad'>;

/** Everyone smiles until a game is scored; then first cheers, second flexes, and everyone below sulks. */
export function moodForPlace(place: number, scored: boolean): Mood {
  if (!scored) return 'happy';
  if (place === 1) return 'cheer';
  if (place === 2) return 'flex';
  return 'sad';
}

/** The picture for a mood: the matching reaction face, falling back to the avatar (or photo) when it has not been drawn. */
export function faceFor(player: Player, mood: Mood): string | null {
  const fallback = player.avatarUrl ?? player.photoUrl;
  return mood === 'happy' ? fallback : (player.reactionFaces[mood] ?? fallback);
}

/** The player with their mood face standing in for the avatar, for components that just show `avatarUrl`. */
export const wearingMood = (player: Player, mood: Mood): Player => ({ ...player, avatarUrl: faceFor(player, mood) });
