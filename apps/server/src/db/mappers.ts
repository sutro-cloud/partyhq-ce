import { z } from 'zod';
import {
  Game,
  GameId,
  GameTranslations,
  Player,
  PlayerId,
  ReactionKind,
  SceneKey,
  Team,
  TeamId,
  type SongAudio,
  Material,
  PlayersPerTeam,
} from '@playgiving/shared';
import type { games, players, teams } from '@playgiving/db';
import { smallUrl } from '../media/smallImages.ts';

export type PlayerRow = typeof players.$inferSelect;
export type TeamRow = typeof teams.$inferSelect;
export type GameRow = typeof games.$inferSelect;

export const uploadUrl = (relPath: string | null): string | null => (relPath ? `/uploads/${relPath}` : null);

export function toPlayer(row: PlayerRow): Player {
  return {
    id: PlayerId.parse(row.id),
    name: row.name,
    username: row.username,
    role: row.role,
    teamId: row.teamId === null ? null : TeamId.parse(row.teamId),
    photoUrl: smallUrl(row.photoPath),
    avatarUrl: smallUrl(row.avatarPath),
    avatarJob: row.avatarJobStatus === 'failed' ? { status: 'failed', error: row.avatarJobError ?? 'avatarGenerationFailed' } : { status: row.avatarJobStatus },
    reactionFaces: Object.fromEntries(
      Object.entries(row.reactionFaces).flatMap(([kind, path]) => (ReactionKind.safeParse(kind).success && path ? [[kind, smallUrl(path)!]] : [])),
    ),
    language: row.language,
  };
}

export function toTeam(row: TeamRow): Team {
  return { id: TeamId.parse(row.id), name: row.name, color: row.color, emoji: row.emoji, sortOrder: row.sortOrder };
}

function toVideo(row: GameRow): Game['video'] {
  if (row.videoKind === 'youtube' && row.videoRef) return { kind: 'youtube', youtubeId: row.videoRef };
  if (row.videoKind === 'instagram' && row.videoRef) {
    const download =
      row.videoJob === 'downloading' ? ({ status: 'downloading' } as const) : ({ status: 'failed', error: row.videoJobError ?? 'videoNotDownloaded' } as const);
    return { kind: 'instagram', instagramId: row.videoRef, download };
  }
  const url = row.videoKind === 'file' ? uploadUrl(row.videoRef) : null;
  return url ? { kind: 'file', url, source: row.videoSource } : null;
}

/** Where a YouTube song's downloaded audio stands. */
export type AudioStatus = (youtubeId: string) => SongAudio;

/** The media a game points at that lives outside its row: downloaded song audio and voice clips. */
export type GameMedia = { songAudio: AudioStatus; speechClip: (text: string) => string | null };

export function toGame(row: GameRow, { songAudio: audio, speechClip }: GameMedia): Game {
  const musicUrl = uploadUrl(row.musicPath);
  return {
    id: GameId.parse(row.id),
    name: row.name,
    emoji: row.emoji,
    instructions: row.instructions,
    type: row.gameType,
    playMode: row.playMode,
    durationSec: row.durationSec,
    ranking: row.ranking,
    words: row.words,
    decoys: row.decoys,
    speech:
      row.gameType === 'randomaction'
        ? Object.fromEntries(
            [...row.words, ...row.decoys].flatMap((word) => {
              const url = speechClip(word);
              return url ? [[word, url]] : [];
            }),
          )
        : {},
    scene: SceneKey.parse(row.scene),
    video: toVideo(row),
    music: musicUrl
      ? { kind: 'file', url: musicUrl, name: row.musicName ?? 'Music' }
      : row.musicYoutubeId
        ? { kind: 'youtube', youtubeId: row.musicYoutubeId, audio: audio(row.musicYoutubeId) }
        : null,
    noMusic: row.noMusic,
    translations: GameTranslations.catch({}).parse(row.translations),
    sortOrder: row.sortOrder,
    completed: row.completed,
    participants: row.participants?.map((id) => PlayerId.parse(id)) ?? null,
    playersPerTeam: PlayersPerTeam.nullable().catch(null).parse(row.playersPerTeam),
    materials: z.array(Material).catch([]).parse(row.materials),
  };
}
