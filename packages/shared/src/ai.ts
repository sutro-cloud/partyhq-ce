import { z } from 'zod';

/**
 * The model each AI feature asks for, unless the room owner's account names another in the admin portal. OpenAI
 * draws (avatars, reaction faces, theme logos), speaks (random action), and translates; Gemini only films.
 */
export const AI_MODEL_DEFAULTS = {
  image: 'gpt-image-2.6-flare',
  translation: 'gpt-6.1-terra',
  speech: 'gpt-4o-mini-tts',
  video: 'gemini-omni-1.2-flash',
} as const;
export type AiModelKey = keyof typeof AI_MODEL_DEFAULTS;
export type AiProvider = 'openai' | 'gemini';

export const ModelName = z
  .string()
  .trim()
  .regex(/^[\w.:/-]{1,100}$/, 'aiModelNameFormat');
export const AiModels = z.object({ image: ModelName, translation: ModelName, speech: ModelName, video: ModelName });
export type AiModels = z.infer<typeof AiModels>;

/** What a room can do with its owner's keys: drawing and voices and translation need OpenAI, videos need Gemini. */
export const AiFeatures = z.object({ avatars: z.boolean(), translations: z.boolean(), voices: z.boolean(), videos: z.boolean() });
export type AiFeatures = z.infer<typeof AiFeatures>;
export const NO_AI: AiFeatures = { avatars: false, translations: false, voices: false, videos: false };
