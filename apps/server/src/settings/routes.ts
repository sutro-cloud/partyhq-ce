import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { songYoutubeId } from '../games/routes.ts';
import { getSettings, getSong, saveSettings, setSong, type SongSlot, type StoredSong } from './store.ts';

export function registerSettingsRoutes({ db, handle, realtime, uploads, songAudio }: Deps): void {
  const current = () => getSettings(db, songAudio.status);
  handle(routes.getSettings, current);

  handle(routes.updateSettings, ({ body }) => {
    saveSettings(db, body);
    realtime.changed('settings');
    // The event title is part of the public theme too, so screens before login show it.
    if (body.eventTitle !== undefined) realtime.changed('theme');
    return current();
  });

  /** Swaps one of the Settings songs, and removes the old file once nothing points at it. */
  const replaceSong = async (slot: SongSlot, song: StoredSong | null) => {
    const previous = getSong(db, slot);
    setSong(db, slot, song);
    if (previous?.kind === 'file') await uploads.remove(previous.relPath);
    if (song?.kind === 'youtube') songAudio.ensure(song.youtubeId);
    realtime.changed('settings');
    return current();
  };

  handle(routes.uploadDefaultMusic, ({ body }) => replaceSong('defaultMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }));
  handle(routes.setDefaultMusicLink, ({ body }) => replaceSong('defaultMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deleteDefaultMusic, () => replaceSong('defaultMusic', null));

  handle(routes.uploadPodiumMusic, ({ body }) => replaceSong('podiumMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }));
  handle(routes.setPodiumMusicLink, ({ body }) => replaceSong('podiumMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deletePodiumMusic, () => replaceSong('podiumMusic', null));
}
