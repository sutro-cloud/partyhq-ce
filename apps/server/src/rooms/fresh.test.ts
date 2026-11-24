import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDb, rooms } from '@playgiving/db';
import { expect, it } from 'vitest';

it('starts a fresh install with no rooms', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'playgiving-fresh-'));
  const { db, close } = await openDb(dir);
  try {
    expect(db.select().from(rooms).all()).toEqual([]);
  } finally {
    close();
    rmSync(dir, { recursive: true, force: true });
  }
});
