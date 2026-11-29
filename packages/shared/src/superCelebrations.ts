import { z } from 'zod';
import { PlayerId, SuperCelebrationId } from './ids.ts';

/** The longest a super celebration plays on the TV. */
export const SUPER_CELEBRATION_SECONDS = 6;
export const SUPER_CELEBRATION_PROMPT_MAX = 400;
/** The most super celebrations a room keeps, made or on their way; guests delete some to make more. */
export const SUPER_CELEBRATIONS_MAX = 200;
/** The most super celebrations one player keeps, made or on their way; they delete some to make more. */
export const SUPER_CELEBRATIONS_PER_PLAYER_MAX = 10;

/**
 * Where a super celebration stands. It waits its turn in `queued` (`ahead` is how many requests,
 * from any room, are in line before it), is `generating` once the video AI has it, and ends up
 * `ready` to watch or `failed`.
 */
export const SuperCelebrationJob = z.discriminatedUnion('status', [
  z.object({ status: z.literal('queued'), ahead: z.number().int().min(0) }),
  z.object({ status: z.literal('generating') }),
  z.object({ status: z.literal('ready'), videoUrl: z.string(), durationMs: z.number().int().positive() }),
  /** `blocked`: Google's safety filters refused it, so the description or the cast has to change before trying again. */
  z.object({ status: z.literal('failed'), error: z.string(), blocked: z.boolean() }),
]);
export type SuperCelebrationJob = z.infer<typeof SuperCelebrationJob>;

/** The one or two players whose characters star in a video. Whoever asks picks them, themselves or not. */
export const SuperCelebrationCast = z
  .array(PlayerId)
  .min(1, 'castRequired')
  .max(2, 'castMax')
  .refine((ids) => new Set(ids).size === ids.length, 'castDistinct');

/** A short AI video of one or two characters celebrating in a scene a player described. */
export const SuperCelebration = z.object({
  id: SuperCelebrationId,
  /** Who asked for it, and so can cancel it, delete it, and send it to the TV. */
  playerId: PlayerId,
  cast: SuperCelebrationCast,
  prompt: z.string(),
  createdAt: z.number(),
  job: SuperCelebrationJob,
});
export type SuperCelebration = z.infer<typeof SuperCelebration>;

/** A ready video booked on the TV from `startsAt` to `endsAt` (server time). Bookings play one after another. */
export const SuperCelebrationOnAir = z.object({
  id: SuperCelebrationId,
  cast: SuperCelebrationCast,
  videoUrl: z.string(),
  startsAt: z.number(),
  endsAt: z.number(),
});
export type SuperCelebrationOnAir = z.infer<typeof SuperCelebrationOnAir>;

export const SuperCelebrationState = z.object({
  /** The host turned super celebrations on for this room (Settings). */
  enabled: z.boolean(),
  /** The server has a video AI key, so super celebrations can be made at all. */
  available: z.boolean(),
  /** The host paused them on the TV for now (from the remote): videos can still be made, but none is sent to the TV. */
  paused: z.boolean(),
  /** The caller's own celebrations, newest first; the host sees everyone's. */
  items: z.array(SuperCelebration),
  /** What the TV plays now and next, in order. */
  onAir: z.array(SuperCelebrationOnAir),
});
export type SuperCelebrationState = z.infer<typeof SuperCelebrationState>;

export const PauseSuperCelebrationsBody = z.object({ paused: z.boolean() });

export const CreateSuperCelebrationBody = z.object({
  prompt: z.string().trim().min(3, 'celebrationPromptShort').max(SUPER_CELEBRATION_PROMPT_MAX),
  cast: SuperCelebrationCast,
});
