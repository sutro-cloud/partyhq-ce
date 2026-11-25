import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

export type AdminConfig = {
  port: number;
  host: string;
  dataDir: string;
  /** The address people open the admin site at. Google sends them back to `<serviceUrl>/api/auth/google/callback`. */
  serviceUrl: string;
  /** The game's address, for "Open room" links and the "join at" line. */
  playUrl: string;
  /** Null until both the client id and secret are set. */
  google: { clientId: string; clientSecret: string } | null;
  /** Email-and-password accounts, on unless ADMIN_PASSWORD_AUTH turns them off. */
  passwordAuth: boolean;
  /** Who may sign in: exact emails, `@domain.com` for a whole domain, or `*`. Empty lets anyone in. */
  allowedEmails: string[];
};

const Switch = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.enum(['true', 'false', 'on', 'off', 'yes', 'no', '1', '0']))
  .transform((value) => ['true', 'on', 'yes', '1'].includes(value));

const Url = z.url().transform((url) => url.replace(/\/+$/, ''));

const Env = z.object({
  ADMIN_SERVICE_PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  HOST: z.string().default('0.0.0.0'),
  DATA_DIR: z.string().default('./data'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  ADMIN_SERVICE_URL: Url.optional(),
  PLAY_URL: Url.optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  ADMIN_PASSWORD_AUTH: Switch.default(true),
  ADMIN_ALLOWED_EMAILS: z.string().default(''),
});

/**
 * In production each server serves its own site, so the addresses default to their ports on this
 * computer. In dev the Vite servers sit in front (5173 for the game, 5174 for admin).
 */
export function parseAdminConfig(env: Record<string, string | undefined>, production: boolean): AdminConfig {
  // `KEY=` in a .env file means "unset", so defaults still apply.
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ''));
  const parsed = Env.parse(present);
  const clientId = parsed.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = parsed.GOOGLE_CLIENT_SECRET?.trim();
  return {
    port: parsed.ADMIN_SERVICE_PORT,
    host: parsed.HOST,
    dataDir: path.resolve(REPO_ROOT, parsed.DATA_DIR),
    serviceUrl: parsed.ADMIN_SERVICE_URL ?? (production ? `http://localhost:${parsed.ADMIN_SERVICE_PORT}` : 'http://localhost:5174'),
    playUrl: parsed.PLAY_URL ?? (production ? `http://localhost:${parsed.PORT}` : 'http://localhost:5173'),
    google: clientId && clientSecret ? { clientId, clientSecret } : null,
    passwordAuth: parsed.ADMIN_PASSWORD_AUTH,
    allowedEmails: parsed.ADMIN_ALLOWED_EMAILS.split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  };
}

export function emailAllowed(allowed: readonly string[], email: string): boolean {
  if (allowed.length === 0) return true;
  const normalized = email.toLowerCase();
  return allowed.some((entry) => entry === '*' || entry === normalized || (entry.startsWith('@') && normalized.endsWith(entry)));
}

/**
 * Reads process.env, then (in production) the repo-root .env.production, then .env: the first to set a value wins, so
 * .env.production overrides .env for `just admin` alone. Exits with one readable line when the config is unusable.
 */
export function loadAdminConfig(production: boolean): AdminConfig {
  const files = production ? ['.env.production', '.env'] : ['.env'];
  for (const file of files.map((name) => path.join(REPO_ROOT, name))) if (existsSync(file)) process.loadEnvFile(file);
  try {
    return parseAdminConfig(process.env, production);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      console.error(`.env is not usable: ${issue?.path.join('.')}: ${issue?.message}`);
      process.exit(1);
    }
    throw error;
  }
}
