import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { accounts, kv, type Db } from '@playgiving/db';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { secretsFromKey, type Secrets } from './secrets.ts';

const SealedWifi = z.object({ sealed: z.string() });

/**
 * When SECRET_KEY is set and the data folder still has the `secret.key` the server made before, re-seals every
 * sealed value (the accounts' AI keys and each room's Wi-Fi) with SECRET_KEY, then deletes the file. A value that
 * already opens with SECRET_KEY is left alone, so a start that stopped halfway simply finishes the job; the file goes
 * only once everything is moved. Returns how many values it re-sealed.
 */
export function moveToSecretKey(db: Db, dataDir: string, secrets: Secrets): number {
  const file = path.join(dataDir, 'secret.key');
  if (!existsSync(file)) return 0;
  const old = secretsFromKey(Buffer.from(readFileSync(file, 'utf8').trim(), 'base64'));
  /** The value sealed with SECRET_KEY, or null when it needs no change (already moved, or not openable with either). */
  const moved = (sealed: string | null): string | null => {
    if (!sealed || secrets.open(sealed) !== null) return null;
    const text = old.open(sealed);
    return text === null ? null : secrets.seal(text);
  };

  let count = 0;
  db.transaction((tx) => {
    for (const row of tx.select().from(accounts).all()) {
      const openai = moved(row.openaiApiKey);
      const gemini = moved(row.geminiApiKey);
      if (openai === null && gemini === null) continue;
      tx.update(accounts)
        .set({ ...(openai !== null && { openaiApiKey: openai }), ...(gemini !== null && { geminiApiKey: gemini }) })
        .where(eq(accounts.id, row.id))
        .run();
      count += Number(openai !== null) + Number(gemini !== null);
    }
    for (const row of tx.select().from(kv).where(eq(kv.key, 'wifi')).all()) {
      const stored = SealedWifi.safeParse(row.value);
      const wifi = stored.success ? moved(stored.data.sealed) : null;
      if (wifi === null) continue;
      tx.update(kv)
        .set({ value: { sealed: wifi } })
        .where(and(eq(kv.roomId, row.roomId), eq(kv.key, 'wifi')))
        .run();
      count++;
    }
  });
  rmSync(file);
  return count;
}
