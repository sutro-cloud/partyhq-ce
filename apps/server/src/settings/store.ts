import { DEFAULT_SETTINGS, Settings, SettingsTranslations, type Song } from '@playgiving/shared';
import { z } from 'zod';
import { type Db, kv } from '@playgiving/db';
import { inArray } from 'drizzle-orm';
import { kvDelete, kvGet, kvSet } from '../db/kv.ts';
import { uploadUrl, type AudioStatus } from '../db/mappers.ts';

const KEY = 'settings';
/** AI translations of the title, prize, and join message: written by the translator, never by the settings form. */
const TRANSLATIONS_KEY = 'settingsTranslations';

/** The songs Settings holds, each under its own kv key, outside the settings form's fields. */
export type SongSlot = 'defaultMusic' | 'podiumMusic' | 'lobbyMusic' | 'tourMusic';
const SLOTS: readonly SongSlot[] = ['defaultMusic', 'podiumMusic', 'lobbyMusic', 'tourMusic'];
const NO_SONGS = { defaultMusic: true, podiumMusic: true, lobbyMusic: true, tourMusic: true } as const;

/** A song as stored: an uploaded file's path on disk, or a YouTube id. */
const StoredSong = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), relPath: z.string(), name: z.string() }),
  z.object({ kind: z.literal('youtube'), youtubeId: z.string() }),
]);
export type StoredSong = z.infer<typeof StoredSong>;

export function getSong(db: Db, roomId: string, slot: SongSlot): StoredSong | null {
  const parsed = StoredSong.safeParse(kvGet(db, roomId, slot));
  return parsed.success ? parsed.data : null;
}

export function setSong(db: Db, roomId: string, slot: SongSlot, song: StoredSong | null): void {
  if (song) kvSet(db, roomId, slot, song);
  else kvDelete(db, roomId, slot);
}

function toSong(stored: StoredSong | null, audio: AudioStatus): Song | null {
  if (!stored) return null;
  return stored.kind === 'file' ? { kind: 'file', url: uploadUrl(stored.relPath)!, name: stored.name } : { ...stored, audio: audio(stored.youtubeId) };
}

/** The YouTube songs every room's Settings hold, so their audio can be downloaded. */
export const settingsYoutubeIds = (db: Db): string[] =>
  db
    .select({ key: kv.key, value: kv.value })
    .from(kv)
    .where(inArray(kv.key, [...SLOTS]))
    .all()
    .flatMap(({ value }) => {
      const song = StoredSong.safeParse(value);
      return song.success && song.data.kind === 'youtube' ? [song.data.youtubeId] : [];
    });

type Plain = Omit<Settings, SongSlot>;
const { defaultMusic: _default, podiumMusic: _podium, lobbyMusic: _lobby, tourMusic: _tour, ...PLAIN_DEFAULTS } = DEFAULT_SETTINGS;

/** Settings without the songs: everything a server feature reads (the title, the reaction cooldown). */
export function readSettings(db: Db, roomId: string): Plain {
  const stored = kvGet(db, roomId, KEY);
  const translations = SettingsTranslations.catch({}).parse(kvGet(db, roomId, TRANSLATIONS_KEY) ?? {});
  const merged = Settings.omit(NO_SONGS).safeParse({ ...PLAIN_DEFAULTS, ...(typeof stored === 'object' && stored ? stored : {}), translations });
  return merged.success ? merged.data : PLAIN_DEFAULTS;
}

/** Settings as the app sees them, songs included. */
export function getSettings(db: Db, roomId: string, audio: AudioStatus): Settings {
  const songs = Object.fromEntries(SLOTS.map((slot) => [slot, toSong(getSong(db, roomId, slot), audio)])) as Pick<Settings, SongSlot>;
  return { ...readSettings(db, roomId), ...songs };
}

/** Saves everything but the Wi-Fi, which is sealed under its own key (`wifi.ts`) and never stored here. */
export function saveSettings(db: Db, roomId: string, patch: Partial<Omit<Plain, 'translations'>>): void {
  const { translations: _, wifiName: _name, wifiPassword: _password, ...current } = { ...readSettings(db, roomId), ...patch };
  kvSet(db, roomId, KEY, current);
}

export function saveSettingsTranslations(db: Db, roomId: string, translations: SettingsTranslations): void {
  kvSet(db, roomId, TRANSLATIONS_KEY, translations);
}
