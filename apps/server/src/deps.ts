import type { AvatarService } from './avatar/service.ts';
import type { Config } from './config.ts';
import type { Db } from './db/client.ts';
import type { Handle } from './http.ts';
import type { LiveRooms } from './live/store.ts';
import type { Uploads } from './media/uploads.ts';
import type { VideoDownloads } from './games/downloads.ts';
import type { SongAudioDownloads } from './media/songAudio.ts';
import type { SpeechClips } from './media/speech.ts';
import type { Realtime } from './realtime/socket.ts';
import type { ThemeService } from './theme/service.ts';

export type Deps = {
  config: Config;
  db: Db;
  uploads: Uploads;
  live: LiveRooms;
  /** The .env host's room, which public routes use before anyone logs in. */
  defaultRoomId: string;
  realtime: Realtime;
  avatars: AvatarService;
  themes: ThemeService;
  downloads: VideoDownloads;
  songAudio: SongAudioDownloads;
  speech: SpeechClips;
  handle: Handle;
};
