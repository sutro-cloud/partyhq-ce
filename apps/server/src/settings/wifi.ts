import { kv, type Db } from '@playgiving/db';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { kvDelete, kvGet, kvSet } from '../db/kv.ts';
import type { Secrets } from '../secrets.ts';

/** The party's Wi-Fi, sealed under its own kv key so the database never holds it readable. */
const KEY = 'wifi';
const Wifi = z.object({ wifiName: z.string(), wifiPassword: z.string() });
export type Wifi = z.infer<typeof Wifi>;
const NONE: Wifi = { wifiName: '', wifiPassword: '' };
const Stored = z.object({ sealed: z.string() });

export function readWifi(db: Db, secrets: Secrets, roomId: string): Wifi {
  const stored = Stored.safeParse(kvGet(db, roomId, KEY));
  const opened = stored.success ? secrets.open(stored.data.sealed) : null;
  if (opened === null) return NONE;
  const parsed = Wifi.safeParse(JSON.parse(opened));
  return parsed.success ? parsed.data : NONE;
}

/** Changes the fields given and keeps the other; no Wi-Fi at all leaves no row. */
export function saveWifi(db: Db, secrets: Secrets, roomId: string, patch: Partial<Wifi>): void {
  const current = readWifi(db, secrets, roomId);
  const next = { wifiName: patch.wifiName ?? current.wifiName, wifiPassword: patch.wifiPassword ?? current.wifiPassword };
  if (!next.wifiName && !next.wifiPassword) kvDelete(db, roomId, KEY);
  else kvSet(db, roomId, KEY, { sealed: secrets.seal(JSON.stringify(next)) });
}

/**
 * Moves Wi-Fi saved before it was sealed out of the plain settings and into its sealed key. Runs at every start and
 * does nothing once every room's is sealed. A room that already has a sealed one keeps it.
 */
export function sealPlainWifi(db: Db, secrets: Secrets): void {
  for (const row of db.select().from(kv).where(eq(kv.key, 'settings')).all()) {
    const settings = row.value as Record<string, unknown> | null;
    if (!settings || typeof settings !== 'object' || !('wifiName' in settings || 'wifiPassword' in settings)) continue;
    const { wifiName, wifiPassword, ...rest } = settings;
    const plain = { wifiName: typeof wifiName === 'string' ? wifiName : '', wifiPassword: typeof wifiPassword === 'string' ? wifiPassword : '' };
    db.transaction(() => {
      if (kvGet(db, row.roomId, KEY) === undefined) saveWifi(db, secrets, row.roomId, plain);
      kvSet(db, row.roomId, 'settings', rest);
    });
  }
}
