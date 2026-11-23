import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pin, RoomName, Username } from '@playgiving/shared';
import { z } from 'zod';

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export type AvatarProviderName = 'openai' | 'gemini';

export type Config = {
  port: number;
  host: string;
  /** The .env host, who always has a login in `room`. */
  admin: { room: string; username: string; name: string; pin: string };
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
};

const Env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  ADMIN_ROOM: RoomName.default('rc2026'),
  ADMIN_USERNAME: Username.default('host'),
  ADMIN_NAME: z.string().trim().min(1).max(40).default('Host'),
  ADMIN_PIN: Pin,
  DATA_DIR: z.string().default('./data'),
  AVATAR_PROVIDER: z.enum(['openai', 'gemini', 'none']).optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_IMAGE_MODEL: z.string().default('gpt-image-2.6-flare'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_IMAGE_MODEL: z.string().default('gemini-2.5-flash-image'),
  AVATAR_PROMPT: z.string().optional(),
  OPENAI_SPEECH_MODEL: z.string().default('gpt-4o-mini-tts'),
  OPENAI_SPEECH_VOICE: z.string().default('ash'),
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
    admin: { room: parsed.ADMIN_ROOM, username: parsed.ADMIN_USERNAME, name: parsed.ADMIN_NAME, pin: parsed.ADMIN_PIN },
    dataDir: path.resolve(REPO_ROOT, parsed.DATA_DIR),
    avatar: {
      provider: resolveProvider(parsed.AVATAR_PROVIDER, keys),
      prompt: parsed.AVATAR_PROMPT ?? null,
      openai: { apiKey: keys.openai ?? null, model: parsed.OPENAI_IMAGE_MODEL },
      gemini: { apiKey: keys.gemini ?? null, model: parsed.GEMINI_IMAGE_MODEL },
    },
    speech: { apiKey: keys.openai ?? null, model: parsed.OPENAI_SPEECH_MODEL, voice: parsed.OPENAI_SPEECH_VOICE },
  };
}

/** Reads the repo-root .env, then process.env. Exits with one readable line when the config is unusable. */
export function loadConfig(): Config {
  const envFile = path.join(REPO_ROOT, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  try {
    return parseConfig(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const key = issue?.path.join('.') ?? 'config';
      const hint = key === 'ADMIN_PIN' ? 'Set ADMIN_PIN (4-6 digits) in .env. Copy .env.example to .env to start.' : `Fix ${key} in .env: ${issue?.message}`;
      console.error(hint);
      process.exit(1);
    }
    throw error;
  }
}
