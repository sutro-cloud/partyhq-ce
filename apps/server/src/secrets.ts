import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Seals the values the database must never hold readable (AI keys, the party's Wi-Fi) with AES-256-GCM. A sealed
 * value is `enc:v1:` and the base64url of the IV, the auth tag, and the ciphertext, so a tampered or foreign value
 * fails to open instead of opening wrong.
 */
export type Secrets = {
  seal(text: string): string;
  /** The text a sealed value holds, or null when it can't be opened (another server's key, or damaged). */
  open(sealed: string): string | null;
};

const isSealed = (value: string) => value.startsWith(PREFIX);

export function secretsFromKey(key: Buffer): Secrets {
  if (key.length !== 32) throw new Error('The secret key must be 32 bytes.');
  return {
    seal(text) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
    },
    open(sealed) {
      if (!isSealed(sealed)) return null;
      const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64url');
      if (raw.length < IV_BYTES + TAG_BYTES) return null;
      try {
        const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, IV_BYTES));
        decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
        return Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
      } catch {
        return null;
      }
    },
  };
}

/**
 * The server's key: SECRET_KEY when it is set (any long random text; it is hashed to 32 bytes), else `secret.key`
 * in the data folder, made on the first start. With the key kept apart from the database, a copy of the database
 * alone reveals none of the sealed values. Losing the key loses them: hosts type them in again.
 */
export function loadSecrets(dataDir: string, secretKey: string | null): Secrets {
  if (secretKey) return secretsFromKey(createHash('sha256').update(secretKey).digest());
  const file = path.join(dataDir, 'secret.key');
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600, flag: 'wx' });
  return secretsFromKey(Buffer.from(readFileSync(file, 'utf8').trim(), 'base64'));
}
