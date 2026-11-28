import type { AiClients } from './ai.ts';
import type { AvatarService } from './avatar/service.ts';
import type { Secrets } from './secrets.ts';
import type { Config } from './config.ts';
import type { Db } from '@playgiving/db';
import type { Handle } from './http.ts';
import type { LiveRooms } from './live/store.ts';
import type { Uploads } from './media/uploads.ts';
import type { VideoDownloads } from './games/downloads.ts';
import type { SongAudioDownloads } from './media/songAudio.ts';
import type { SpeechClips } from './media/speech.ts';
import type { Realtime } from './realtime/socket.ts';
import type { SuperCelebrationService } from './superCelebrations/service.ts';
import type { ThemeService } from './theme/service.ts';
import type { TranslationService } from './translation/service.ts';
import type { GameTemplate } from '@playgiving/shared';

export type Deps = {
  config: Config;
  db: Db;
  secrets: Secrets;
  /** A room's AI clients, from its owner's keys. */
  ai: (roomId: string) => AiClients;
  uploads: Uploads;
  live: LiveRooms;
  /** The game library, read from disk at start. */
  gameTemplates: readonly GameTemplate[];
  realtime: Realtime;
  avatars: AvatarService;
  themes: ThemeService;
  downloads: VideoDownloads;
  songAudio: SongAudioDownloads;
  speech: SpeechClips;
  superCelebrations: SuperCelebrationService;
  translations: TranslationService;
  handle: Handle;
};
