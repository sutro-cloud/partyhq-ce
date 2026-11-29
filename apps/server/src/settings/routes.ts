import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { songYoutubeId } from '../games/routes.ts';
import { getSettings, getSong, saveSettings, setSong, type SongSlot, type StoredSong } from './store.ts';
import { readWifi, saveWifi } from './wifi.ts';

export function registerSettingsRoutes({ db, secrets, handle, realtime, uploads, songAudio }: Deps): void {
  const current = (roomId: string) => ({ ...getSettings(db, roomId, songAudio.status), ...readWifi(db, secrets, roomId) });
  handle(routes.getSettings, ({ roomId }) => current(roomId));

  handle(routes.updateSettings, ({ body, roomId }) => {
    saveSettings(db, roomId, body);
    const { wifiName, wifiPassword } = body;
    if (wifiName !== undefined || wifiPassword !== undefined) saveWifi(db, secrets, roomId, { wifiName, wifiPassword });
    realtime.changed(roomId, 'settings');
    // The event title is part of the public theme too, so screens before login show it.
    if (body.eventTitle !== undefined) realtime.changed(roomId, 'theme');
    // Whether super celebrations are on is part of their own state too, which every phone and the remote read.
    if (body.superCelebrations !== undefined) realtime.changed(roomId, 'superCelebrations');
    return current(roomId);
  });

  /** Swaps one of the Settings songs, and removes the old file once nothing points at it. */
  const replaceSong = async (roomId: string, slot: SongSlot, song: StoredSong | null) => {
    const previous = getSong(db, roomId, slot);
    setSong(db, roomId, slot, song);
    if (previous?.kind === 'file') await uploads.remove(previous.relPath);
    if (song?.kind === 'youtube') songAudio.ensure(song.youtubeId);
    realtime.changed(roomId, 'settings');
    return current(roomId);
  };

  handle(routes.uploadDefaultMusic, ({ body, roomId }) =>
    replaceSong(roomId, 'defaultMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }),
  );
  handle(routes.setDefaultMusicLink, ({ body, roomId }) => replaceSong(roomId, 'defaultMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deleteDefaultMusic, ({ roomId }) => replaceSong(roomId, 'defaultMusic', null));

  handle(routes.uploadPodiumMusic, ({ body, roomId }) => replaceSong(roomId, 'podiumMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }));
  handle(routes.setPodiumMusicLink, ({ body, roomId }) => replaceSong(roomId, 'podiumMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deletePodiumMusic, ({ roomId }) => replaceSong(roomId, 'podiumMusic', null));

  handle(routes.uploadLobbyMusic, ({ body, roomId }) => replaceSong(roomId, 'lobbyMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }));
  handle(routes.setLobbyMusicLink, ({ body, roomId }) => replaceSong(roomId, 'lobbyMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deleteLobbyMusic, ({ roomId }) => replaceSong(roomId, 'lobbyMusic', null));

  handle(routes.uploadTourMusic, ({ body, roomId }) => replaceSong(roomId, 'tourMusic', { kind: 'file', relPath: body.relPath, name: body.originalName }));
  handle(routes.setTourMusicLink, ({ body, roomId }) => replaceSong(roomId, 'tourMusic', { kind: 'youtube', youtubeId: songYoutubeId(body.url) }));
  handle(routes.deleteTourMusic, ({ roomId }) => replaceSong(roomId, 'tourMusic', null));
}
