import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export type AvatarProviderName = 'openai' | 'gemini';

export type Config = {
  port: number;
  host: string;
  /** Marks the login cookie Secure, so browsers only send it over https. Off by default, because plain http on the Wi-Fi needs it off. */
  secureCookies: boolean;
  /** The reverse proxies whose X-Forwarded-For names the real client, so per-address limits count each guest; none by default. */
  trustProxy: string[];
  dataDir: string;
  avatar: {
    /** The provider that will actually run: chosen or inferred, and only when its key is set. */
    provider: AvatarProviderName | null;
    prompt: string | null;
    openai: { apiKey: string | null; model: string };
    gemini: { apiKey: string | null; model: string };
  };
  /** Voice clips for random action, read aloud on the TV. Off without an OpenAI key. */
  speech: { apiKey: string | null; model: string; voice: string };
  /** Translates the host's game text into the room's other languages. */
  translation: { apiKey: string | null; model: string };
  /** Super celebration videos, made by Gemini Omni Flash with the Gemini API (AI Studio) key. Off without one. */
  video: { apiKey: string | null; model: string; concurrency: number };
};

const Env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  SECURE_COOKIES: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(['true', 'false', 'on', 'off', 'yes', 'no', '1', '0']))
    .transform((value) => ['true', 'on', 'yes', '1'].includes(value))
    .default(false),
  TRUST_PROXY: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .default([]),
  DATA_DIR: z.string().default('./data'),
  AVATAR_PROVIDER: z.enum(['openai', 'gemini', 'none']).optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_IMAGE_MODEL: z.string().default('gpt-image-2.6-flare'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_IMAGE_MODEL: z.string().default('gemini-2.5-flash-image'),
  AVATAR_PROMPT: z.string().optional(),
  OPENAI_SPEECH_MODEL: z.string().default('gpt-4o-mini-tts'),
  OPENAI_SPEECH_VOICE: z.string().default('coral'),
  OPENAI_TRANSLATION_MODEL: z.string().default('gpt-6.1-terra'),
  VIDEO_MODEL: z.string().default('gemini-omni-1.2-flash'),
  VIDEO_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
});

function resolveProvider(choice: z.infer<typeof Env>['AVATAR_PROVIDER'], keys: Record<AvatarProviderName, string | undefined>): AvatarProviderName | null {
  if (choice === 'none') return null;
  if (choice) return keys[choice] ? choice : null;
  return keys.openai ? 'openai' : keys.gemini ? 'gemini' : null;
}

export function parseConfig(env: Record<string, string | undefined>): Config {
  // `KEY=` in a .env file means "unset", so defaults and inference still apply.
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''));
  const parsed = Env.parse(present);
  const keys = { openai: parsed.OPENAI_API_KEY, gemini: parsed.GEMINI_API_KEY };
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    secureCookies: parsed.SECURE_COOKIES,
    trustProxy: parsed.TRUST_PROXY,
    dataDir: path.resolve(REPO_ROOT, parsed.DATA_DIR),
    avatar: {
      provider: resolveProvider(parsed.AVATAR_PROVIDER, keys),
      prompt: parsed.AVATAR_PROMPT ?? null,
      openai: { apiKey: keys.openai ?? null, model: parsed.OPENAI_IMAGE_MODEL },
      gemini: { apiKey: keys.gemini ?? null, model: parsed.GEMINI_IMAGE_MODEL },
    },
    speech: { apiKey: keys.openai ?? null, model: parsed.OPENAI_SPEECH_MODEL, voice: parsed.OPENAI_SPEECH_VOICE },
    translation: { apiKey: keys.openai ?? null, model: parsed.OPENAI_TRANSLATION_MODEL },
    video: { apiKey: keys.gemini ?? null, model: parsed.VIDEO_MODEL, concurrency: parsed.VIDEO_CONCURRENCY },
  };
}

/**
 * Reads process.env, then (in production) the repo-root .env.production, then .env: the first to set a value wins, so
 * .env.production overrides .env for `just start` alone. Exits with one readable line when the config is unusable.
 */
export function loadConfig(): Config {
  const files = process.env.NODE_ENV === 'production' ? ['.env.production', '.env'] : ['.env'];
  for (const file of files.map((name) => path.join(REPO_ROOT, name))) if (existsSync(file)) process.loadEnvFile(file);
  try {
    return parseConfig(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      console.error(`Fix ${issue?.path.join('.') ?? 'config'} in .env: ${issue?.message}`);
      process.exit(1);
    }
    throw error;
  }
}
