import { z } from 'zod';

export const PlayerId = z.string().min(1).brand<'PlayerId'>();
export type PlayerId = z.infer<typeof PlayerId>;

export const TeamId = z.string().min(1).brand<'TeamId'>();
export type TeamId = z.infer<typeof TeamId>;

export const GameId = z.string().min(1).brand<'GameId'>();
export type GameId = z.infer<typeof GameId>;

export const SuperCelebrationId = z.string().min(1).brand<'SuperCelebrationId'>();
export type SuperCelebrationId = z.infer<typeof SuperCelebrationId>;

export const GalleryPhotoId = z.string().min(1).brand<'GalleryPhotoId'>();
export type GalleryPhotoId = z.infer<typeof GalleryPhotoId>;

export const TiebreakId = z.string().min(1).brand<'TiebreakId'>();
export type TiebreakId = z.infer<typeof TiebreakId>;
