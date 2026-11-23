import { DEFAULT_SETTINGS, Settings, type Song } from '@playgiving/shared';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { kvDelete, kvGet, kvSet } from '../db/kv.ts';
import { uploadUrl, type AudioStatus } from '../db/mappers.ts';

const KEY = 'settings';

/** The songs Settings holds, each under its own kv key, outside the settings form's fields. */
export type SongSlot = 'defaultMusic' | 'podiumMusic';
const SLOTS: readonly SongSlot[] = ['defaultMusic', 'podiumMusic'];

/** A song as stored: an uploaded file's path on disk, or a YouTube id. */
const StoredSong = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), relPath: z.string(), name: z.string() }),
  z.object({ kind: z.literal('youtube'), youtubeId: z.string() }),
]);
export type StoredSong = z.infer<typeof StoredSong>;

export function getSong(db: Db, slot: SongSlot): StoredSong | null {
  const parsed = StoredSong.safeParse(kvGet(db, slot));
  return parsed.success ? parsed.data : null;
}

export function setSong(db: Db, slot: SongSlot, song: StoredSong | null): void {
  if (song) kvSet(db, slot, song);
  else kvDelete(db, slot);
}

function toSong(stored: StoredSong | null, audio: AudioStatus): Song | null {
  if (!stored) return null;
  return stored.kind === 'file' ? { kind: 'file', url: uploadUrl(stored.relPath)!, name: stored.name } : { ...stored, audio: audio(stored.youtubeId) };
}

/** The YouTube songs Settings holds, so their audio can be downloaded. */
export const settingsYoutubeIds = (db: Db): string[] => SLOTS.flatMap((slot) => getSong(db, slot)).flatMap((song) => (song?.kind === 'youtube' ? [song.youtubeId] : []));

type Plain = Omit<Settings, SongSlot>;
const { defaultMusic: _default, podiumMusic: _podium, ...PLAIN_DEFAULTS } = DEFAULT_SETTINGS;

/** Settings without the songs: everything a server feature reads (the title, the reaction cooldown). */
export function readSettings(db: Db): Plain {
  const stored = kvGet(db, KEY);
  const merged = Settings.omit({ defaultMusic: true, podiumMusic: true }).safeParse({ ...PLAIN_DEFAULTS, ...(typeof stored === 'object' && stored ? stored : {}) });
  return merged.success ? merged.data : PLAIN_DEFAULTS;
}

/** Settings as the app sees them, songs included. */
export function getSettings(db: Db, audio: AudioStatus): Settings {
  const songs = Object.fromEntries(SLOTS.map((slot) => [slot, toSong(getSong(db, slot), audio)])) as Pick<Settings, SongSlot>;
  return { ...readSettings(db), ...songs };
}

export function saveSettings(db: Db, patch: Partial<Plain>): void {
  kvSet(db, KEY, { ...readSettings(db), ...patch });
}
