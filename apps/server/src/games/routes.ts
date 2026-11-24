import { randomUUID } from 'node:crypto';
import { CreateGameBody, defaultPlayMode, parseVideoLink, parseYouTubeId, routes, type GameId } from '@playgiving/shared';
import type { z } from 'zod';
import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { type Db, games, players } from '@playgiving/db';
import { toGame, type GameRow } from '../db/mappers.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError, notFound } from '../http-error.ts';
import { applyOrder } from '../order.ts';
import { searchGameTemplates } from './templates.ts';

/** Every listed player must exist in the room; duplicates collapse. */
function requirePlayers(db: Db, roomId: string, ids: readonly string[]): string[] {
  const unique = [...new Set(ids)];
  const found = unique.length
    ? db
        .select({ id: players.id })
        .from(players)
        .where(and(eq(players.roomId, roomId), inArray(players.id, unique)))
        .all()
    : [];
  if (found.length !== unique.length) throw new HttpError(400, 'One of those players no longer exists.');
  return unique;
}

function requireGame(db: Db, id: GameId): GameRow {
  const row = db.select().from(games).where(eq(games.id, id)).get();
  if (!row) throw notFound('Game');
  return row;
}

/** A song link must be YouTube: the TV plays it in a small corner player. */
export function songYoutubeId(url: string): string {
  const id = parseYouTubeId(url);
  if (!id) throw new HttpError(400, 'Use a YouTube link for a song.');
  return id;
}

const uploadedVideo = (row: GameRow) => (row.videoKind === 'file' ? row.videoRef : null);

/** Video columns that say nothing is downloading and the video did not come from a link. */
const NO_DOWNLOAD = { videoSource: null, videoJob: 'idle', videoJobError: null } as const;

export function registerGameRoutes({ db, uploads, handle, realtime, live, downloads, songAudio, speech, gameTemplates }: Deps): void {
  const media = { songAudio: songAudio.status, speechClip: speech.url };
  /** A random action game's actions and throw-off words get voice clips, read aloud on the TV the same way. */
  const voice = (row: GameRow) => {
    if (row.gameType === 'randomaction') speech.ensure([...row.words, ...row.decoys]);
  };
  const listGames = (roomId: string) => db.select().from(games).where(eq(games.roomId, roomId)).orderBy(asc(games.sortOrder), asc(games.createdAt)).all();
  const update = (id: GameId, patch: Partial<typeof games.$inferInsert>) => {
    const row = db.update(games).set(patch).where(eq(games.id, id)).returning().get();
    realtime.changed(row.roomId, 'games');
    voice(row);
    return toGame(row, media);
  };

  /** The video columns for a YouTube or Instagram link. An Instagram post starts out downloading. */
  const linkedVideo = (url: string) => {
    const link = parseVideoLink(url);
    if (!link) throw new HttpError(400, 'Use a YouTube or Instagram video link');
    return link.kind === 'youtube'
      ? { videoKind: 'youtube' as const, videoRef: link.youtubeId, ...NO_DOWNLOAD }
      : { videoKind: 'instagram' as const, videoRef: link.instagramId, ...NO_DOWNLOAD, videoJob: 'downloading' as const };
  };
  /** Starts the download for a game whose video was just set to an Instagram post. */
  const downloadIfInstagram = (row: { id: string; videoKind: string; videoRef: string | null }) => {
    if (row.videoKind === 'instagram' && row.videoRef) downloads.start(row.id, row.videoRef);
  };

  handle(routes.listGames, ({ roomId }) => listGames(roomId).map((row) => toGame(row, media)));

  handle(routes.getGame, ({ id }) => toGame(requireGame(db, id), media));

  /** Adds a game to the end of the room's list, the same way whether the host typed it or picked it from the library. */
  const insertGame = (roomId: string, body: z.output<typeof CreateGameBody>) => {
    const video = body.videoUrl === null ? { videoKind: 'none' as const, videoRef: null, ...NO_DOWNLOAD } : linkedVideo(body.videoUrl);
    const top =
      db
        .select({ value: max(games.sortOrder) })
        .from(games)
        .where(eq(games.roomId, roomId))
        .get()?.value ?? -1;
    const row = db
      .insert(games)
      .values({
        id: randomUUID(),
        roomId,
        name: body.name,
        emoji: body.emoji,
        tagline: body.tagline,
        instructions: body.instructions,
        gameType: body.type,
        playMode: body.playMode ?? defaultPlayMode(body.type),
        durationSec: body.durationSec,
        ranking: body.ranking,
        words: body.words,
        decoys: body.decoys,
        scene: body.scene,
        ...video,
        sortOrder: top + 1,
      })
      .returning()
      .get();
    realtime.changed(roomId, 'games');
    downloadIfInstagram(row);
    voice(row);
    return toGame(row, media);
  };

  handle(routes.createGame, ({ body, roomId }) => insertGame(roomId, body));

  handle(routes.listGameTemplates, ({ query }) => ({
    templates: searchGameTemplates(gameTemplates, query),
    tags: [...new Set(gameTemplates.flatMap((t) => t.tags))].sort(),
  }));

  handle(routes.createGameFromTemplate, ({ body, roomId }) => {
    const template = gameTemplates.find((t) => t.id === body.templateId);
    if (!template) throw new HttpError(404, 'That game is not in the library.');
    const { id: _id, tags: _tags, ...game } = template;
    return insertGame(roomId, game);
  });

  handle(routes.updateGame, async ({ id, body, roomId }) => {
    const current = requireGame(db, id);
    const patch: Partial<typeof games.$inferInsert> = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.emoji !== undefined && { emoji: body.emoji }),
      ...(body.noMusic !== undefined && { noMusic: body.noMusic }),
      ...(body.tagline !== undefined && { tagline: body.tagline }),
      ...(body.instructions !== undefined && { instructions: body.instructions }),
      ...(body.type !== undefined && { gameType: body.type }),
      ...(body.playMode !== undefined && { playMode: body.playMode }),
      ...(body.durationSec !== undefined && { durationSec: body.durationSec }),
      ...(body.ranking !== undefined && { ranking: body.ranking }),
      ...(body.words !== undefined && { words: body.words }),
      ...(body.decoys !== undefined && { decoys: body.decoys }),
      ...(body.scene !== undefined && { scene: body.scene }),
      ...(body.completed !== undefined && { completed: body.completed }),
      ...(body.participants !== undefined && { participants: body.participants && requirePlayers(db, roomId, body.participants) }),
    };

    let staleVideo: string | null = null;
    if (typeof body.videoUrl === 'string') {
      Object.assign(patch, linkedVideo(body.videoUrl));
      staleVideo = uploadedVideo(current);
    } else if (body.videoUrl === null && (current.videoKind === 'youtube' || current.videoKind === 'instagram' || current.videoSource)) {
      // Clearing the link also clears a video that was downloaded from it.
      Object.assign(patch, { videoKind: 'none', videoRef: null, ...NO_DOWNLOAD });
      staleVideo = uploadedVideo(current);
    }

    if (Object.keys(patch).length === 0) return toGame(current, media);
    const game = update(id, patch);
    await uploads.remove(staleVideo);
    if (typeof body.videoUrl === 'string') downloadIfInstagram({ id, videoKind: patch.videoKind ?? '', videoRef: patch.videoRef ?? null });
    return game;
  });

  handle(routes.deleteGame, async ({ id, roomId }) => {
    const current = requireGame(db, id);
    db.delete(games).where(eq(games.id, id)).run();
    live.of(roomId).dropGame(id);
    await Promise.all([uploads.remove(uploadedVideo(current)), uploads.remove(current.musicPath)]);
    realtime.changed(roomId, 'games');
    realtime.changed(roomId, 'results');
    return OK;
  });

  handle(routes.reorderGames, ({ body, roomId }) => {
    const order = applyOrder(
      listGames(roomId).map((g) => g.id),
      body.ids,
    );
    db.transaction((tx) => {
      order.forEach((gameId, index) => tx.update(games).set({ sortOrder: index }).where(eq(games.id, gameId)).run());
    });
    realtime.changed(roomId, 'games');
    return listGames(roomId).map((row) => toGame(row, media));
  });

  handle(routes.uploadGameVideo, async ({ id, body }) => {
    const current = requireGame(db, id);
    const game = update(id, { videoKind: 'file', videoRef: body.relPath, ...NO_DOWNLOAD });
    await uploads.remove(uploadedVideo(current));
    return game;
  });

  handle(routes.deleteGameVideo, async ({ id }) => {
    const current = requireGame(db, id);
    const game = update(id, { videoKind: 'none', videoRef: null, ...NO_DOWNLOAD });
    await uploads.remove(uploadedVideo(current));
    return game;
  });

  handle(routes.uploadGameMusic, async ({ id, body }) => {
    const current = requireGame(db, id);
    const game = update(id, { musicPath: body.relPath, musicName: body.originalName, musicYoutubeId: null });
    await uploads.remove(current.musicPath);
    return game;
  });

  handle(routes.setGameMusicLink, async ({ id, body }) => {
    const current = requireGame(db, id);
    const youtubeId = songYoutubeId(body.url);
    songAudio.ensure(youtubeId);
    const game = update(id, { musicYoutubeId: youtubeId, musicPath: null, musicName: null });
    await uploads.remove(current.musicPath);
    return game;
  });

  handle(routes.deleteGameMusic, async ({ id }) => {
    const current = requireGame(db, id);
    const game = update(id, { musicPath: null, musicName: null, musicYoutubeId: null });
    await uploads.remove(current.musicPath);
    return game;
  });
}
