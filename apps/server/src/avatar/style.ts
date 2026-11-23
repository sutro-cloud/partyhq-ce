import sharp from 'sharp';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { kvDelete, kvGet, kvSet } from '../db/kv.ts';
import type { Uploads } from '../media/uploads.ts';
import type { Image } from './providers.ts';

const KEY = 'avatarStyle';
const Stored = z.object({ path: z.string() }).nullable().catch(null);

/** Shrinks a phone photo before upload: providers bill by input size and do not need 4000 px. */
export async function preparePhoto(bytes: Buffer): Promise<Image> {
  const jpeg = await sharp(bytes).rotate().resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  return { bytes: jpeg, mime: 'image/jpeg' };
}

/**
 * The style reference: one still PNG that every avatar request includes, so all characters
 * share a look. It is a frozen copy, not a link to a player, so regenerating that player
 * later cannot drift everyone else's style.
 */
export class AvatarStyle {
  constructor(
    private readonly db: Db,
    private readonly uploads: Uploads,
  ) {}

  url(roomId: string): string | null {
    const stored = Stored.parse(kvGet(this.db, roomId, KEY));
    return stored ? `/uploads/${stored.path}` : null;
  }

  async reference(roomId: string): Promise<Image | null> {
    const stored = Stored.parse(kvGet(this.db, roomId, KEY));
    if (!stored) return null;
    try {
      return { bytes: await this.uploads.read(stored.path), mime: 'image/png' };
    } catch {
      return null;
    }
  }

  /** Freezes the first frame of an avatar (GIF or still) as the reference for everyone. */
  async adopt(roomId: string, avatar: Buffer): Promise<void> {
    const still = await sharp(avatar).resize(512, 512, { fit: 'cover' }).png().toBuffer();
    const path = await this.uploads.save('avatar', still, 'image/png');
    await this.replace(roomId, path);
  }

  async clear(roomId: string): Promise<void> {
    await this.replace(roomId, null);
  }

  private async replace(roomId: string, path: string | null): Promise<void> {
    const previous = Stored.parse(kvGet(this.db, roomId, KEY));
    if (path) kvSet(this.db, roomId, KEY, { path });
    else kvDelete(this.db, roomId, KEY);
    if (previous) await this.uploads.remove(previous.path);
  }
}
