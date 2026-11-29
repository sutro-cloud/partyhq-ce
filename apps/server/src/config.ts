import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export type Config = {
  port: number;
  host: string;
  /** Marks the login cookies Secure, so browsers only send them over https. Off by default, because plain http on the Wi-Fi needs it off. */
  secureCookies: boolean;
  /** The reverse proxies whose X-Forwarded-For names the real client, so per-address limits count each guest; none by default. */
  trustProxy: string[];
  /** The address people open the app at when it runs on a domain, like https://party.example.com; null on the Wi-Fi. */
  customDomain: string | null;
  dataDir: string;
  /** Seals the AI keys and the Wi-Fi in the database; null keeps the key in `secret.key` in the data folder. */
  secretKey: string | null;
  /** Whether more people can make admin accounts after the first one. */
  allowMultipleAdmins: boolean;
  /** Replaces the art direction sent with every photo. */
  avatarPrompt: string | null;
  /** How many super celebration videos are made at once across every room. */
  videoConcurrency: number;
};

const Switch = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.enum(['true', 'false', 'on', 'off', 'yes', 'no', '1', '0']))
  .transform((value) => ['true', 'on', 'yes', '1'].includes(value));

/** A domain like `party.example.com` means https; a full address is kept as it is, without a trailing slash. */
const Domain = z
  .string()
  .trim()
  .transform((value) => (/^https?:\/\//i.test(value) ? value : `https://${value}`))
  .pipe(z.url())
  .transform((url) => url.replace(/\/+$/, ''));

const Env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8022),
  HOST: z.string().default('0.0.0.0'),
  SECURE_COOKIES: Switch.default(false),
  TRUST_PROXY: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .default([]),
  CUSTOM_DOMAIN: Domain.optional(),
  DATA_DIR: z.string().default('./data'),
  SECRET_KEY: z.string().min(16, 'use at least 16 characters').optional(),
  ALLOW_MULTIPLE_ADMINS: Switch.default(false),
  AVATAR_PROMPT: z.string().optional(),
  VIDEO_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
});

export function parseConfig(env: Record<string, string | undefined>): Config {
  // `KEY=` in a .env file means "unset", so defaults still apply.
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''));
  const parsed = Env.parse(present);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    secureCookies: parsed.SECURE_COOKIES,
    trustProxy: parsed.TRUST_PROXY,
    customDomain: parsed.CUSTOM_DOMAIN ?? null,
    dataDir: path.resolve(REPO_ROOT, parsed.DATA_DIR),
    secretKey: parsed.SECRET_KEY ?? null,
    allowMultipleAdmins: parsed.ALLOW_MULTIPLE_ADMINS,
    avatarPrompt: parsed.AVATAR_PROMPT ?? null,
    videoConcurrency: parsed.VIDEO_CONCURRENCY,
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
