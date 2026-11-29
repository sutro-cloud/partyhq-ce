import { randomUUID } from 'node:crypto';
import {
  CreateGameBody,
  GAME_TRANSLATED_FIELDS,
  type GameType,
  wordLimits,
  type MaterialTranslations,
  GameId,
  PlayerId,
  PlayersPerTeam,
  TeamId,
  dealLineups,
  gameOnTv,
  GameTranslations,
  contentFingerprint,
  defaultPlayMode,
  libraryGameText,
  parseVideoLink,
  parseYouTubeId,
  routes,
  msg,
} from '@playgiving/shared';
import type { z } from 'zod';
import { and, asc, eq, inArray, max } from 'drizzle-orm';
import { type Db, games, players } from '@playgiving/db';
import { toGame, type GameMedia, type GameRow } from '../db/mappers.ts';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';
import { HttpError } from '../http-error.ts';
import { applyOrder } from '../order.ts';
import { requireRoomForGame } from '../players/limits.ts';
import { readSettings } from '../settings/store.ts';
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
  if (found.length !== unique.length) throw new HttpError(400, msg('playersGone'));
  return unique;
}

function requireGame(db: Db, id: GameId): GameRow {
  const row = db.select().from(games).where(eq(games.id, id)).get();
  if (!row) throw new HttpError(404, msg('gameNotFound'));
  return row;
}

/** A game's lists fit its type: Guess the word holds more words than Random action holds actions. */
function requireWordLimits(type: GameType, words: readonly string[], decoys: readonly string[]): void {
  const limits = wordLimits(type);
  if (words.length > limits.words) throw new HttpError(400, msg('tooManyWords', { max: limits.words }));
  if (decoys.length > limits.decoys) throw new HttpError(400, msg('tooManyDecoys', { max: limits.decoys }));
}

/** A short id for a checklist item, unique within its game. */
const materialId = () => randomUUID().slice(0, 8);

/** The host's checklist as saved: new items get an id, and an id used twice keeps only its first item. */
function withIds(items: readonly { id?: string; name: string; perTeam: boolean; ready: boolean; translations?: MaterialTranslations }[]) {
  const seen = new Set<string>();
  return items.flatMap(({ id = materialId(), ...item }) => (seen.has(id) ? [] : (seen.add(id), [{ id, ...item }])));
}

/** A song link must be YouTube: the TV plays it in a small corner player. */
export function songYoutubeId(url: string): string {
  const id = parseYouTubeId(url);
  if (!id) throw new HttpError(400, msg('songNeedsYoutube'));
  return id;
}

const uploadedVideo = (row: GameRow) => (row.videoKind === 'file' ? row.videoRef : null);

/** Video columns that say nothing is downloading and the video did not come from a link. */
const NO_DOWNLOAD = { videoSource: null, videoJob: 'idle', videoJobError: null } as const;

export function registerGameRoutes({ db, ai, uploads, handle, realtime, live, downloads, songAudio, speech, gameTemplates }: Deps): void {
  /** A room's game media: voice clips are spoken in the room's language. */
  const media = (roomId: string): GameMedia => {
    const { language } = readSettings(db, roomId);
    const { voice } = ai(roomId);
    return { songAudio: songAudio.status, speechClip: (text) => speech.url(text, language, voice) };
  };
  /** A random action game's actions and throw-off words get voice clips in the room's language, read aloud on the TV the same way. */
  const voice = (row: GameRow) => {
    if (row.gameType === 'randomaction') speech.ensure([...row.words, ...row.decoys], readSettings(db, row.roomId).language, ai(row.roomId).speaker);
  };
  const listGames = (roomId: string) => db.select().from(games).where(eq(games.roomId, roomId)).orderBy(asc(games.sortOrder), asc(games.createdAt)).all();
  const update = (id: GameId, patch: Partial<typeof games.$inferInsert>) => {
    const row = db.update(games).set(patch).where(eq(games.id, id)).returning().get();
    realtime.changed(row.roomId, 'games');
    voice(row);
    return toGame(row, media(row.roomId));
  };

  /** The video columns for a YouTube or Instagram link. An Instagram post starts out downloading. */
  const linkedVideo = (url: string) => {
    const link = parseVideoLink(url);
    if (!link) throw new HttpError(400, msg('videoLinkRequired'));
    return link.kind === 'youtube'
      ? { videoKind: 'youtube' as const, videoRef: link.youtubeId, ...NO_DOWNLOAD }
      : { videoKind: 'instagram' as const, videoRef: link.instagramId, ...NO_DOWNLOAD, videoJob: 'downloading' as const };
  };
  /** Starts the download for a game whose video was just set to an Instagram post. */
  const downloadIfInstagram = (row: { id: string; videoKind: string; videoRef: string | null }) => {
    if (row.videoKind === 'instagram' && row.videoRef) downloads.start(row.id, row.videoRef);
  };

  handle(routes.listGames, ({ roomId }) => listGames(roomId).map((row) => toGame(row, media(row.roomId))));

  handle(routes.setGameTranslation, ({ id, roomId, body: { language, ...text } }) => {
    const row = requireGame(db, id);
    const room = readSettings(db, roomId).language;
    if (language === room) throw new HttpError(400, msg('translationIsRoomLanguage'));
    // Fingerprinted against the original as it is now, so the editor can tell when the original moves on.
    const source = contentFingerprint(
      room,
      GAME_TRANSLATED_FIELDS.map((field) => row[field]),
    );
    return update(id, { translations: { ...GameTranslations.catch({}).parse(row.translations), [language]: { ...text, source, edited: true } } });
  });

  // The cleared translations are stale, so the room's translator, hearing the change, makes them all again.
  handle(routes.regenerateGameTranslations, ({ id }) => update(id, { translations: {} }));

  handle(routes.getGame, ({ id, roomId }) => toGame(requireGame(db, id), media(roomId)));

  /** Adds a game to the end of the room's list, the same way whether the host typed it or picked it from the library. */
  const insertGame = (roomId: string, body: z.output<typeof CreateGameBody>, translations: GameTranslations = {}) => {
    requireRoomForGame(db, roomId);
    requireWordLimits(body.type, body.words, body.decoys);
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
        instructions: body.instructions,
        gameType: body.type,
        playMode: body.playMode ?? defaultPlayMode(body.type),
        durationSec: body.durationSec,
        ranking: body.ranking,
        words: body.words,
        decoys: body.decoys,
        scene: body.scene,
        playersPerTeam: body.playersPerTeam,
        materials: body.materials.map((m) => ({
          id: materialId(),
          name: m.name,
          perTeam: m.perTeam,
          ready: false,
          ...(m.translations && { translations: m.translations }),
        })),
        ...video,
        translations,
        sortOrder: top + 1,
      })
      .returning()
      .get();
    realtime.changed(roomId, 'games');
    downloadIfInstagram(row);
    voice(row);
    return toGame(row, media(row.roomId));
  };

  handle(routes.createGame, ({ body, roomId }) => insertGame(roomId, body));

  handle(routes.listGameTemplates, ({ query }) => ({
    templates: searchGameTemplates(gameTemplates, query),
    tags: [...new Set(gameTemplates.flatMap((t) => t.tags))].sort(),
  }));

  handle(routes.createGameFromTemplate, ({ body, roomId }) => {
    const template = gameTemplates.find((t) => t.id === body.templateId);
    if (!template) throw new HttpError(404, msg('templateNotInLibrary'));
    const { id: _id, tags: _tags, translations: _translations, ...game } = template;
    // The library's own translations come along, so a game added in a translated room needs no AI.
    const { translations, ...text } = libraryGameText(template, readSettings(db, roomId).language);
    return insertGame(roomId, { ...game, ...text }, translations);
  });

  handle(routes.updateGame, async ({ id, body, roomId }) => {
    const current = requireGame(db, id);
    // A new type checks the lists the game already has; new lists check against the type it will have.
    if (body.type !== undefined || body.words !== undefined || body.decoys !== undefined) {
      requireWordLimits(body.type ?? current.gameType, body.words ?? current.words, body.decoys ?? current.decoys);
    }
    const patch: Partial<typeof games.$inferInsert> = {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.emoji !== undefined && { emoji: body.emoji }),
      ...(body.noMusic !== undefined && { noMusic: body.noMusic }),
      ...(body.instructions !== undefined && { instructions: body.instructions }),
      ...(body.type !== undefined && { gameType: body.type }),
      ...(body.playMode !== undefined && { playMode: body.playMode }),
      ...(body.durationSec !== undefined && { durationSec: body.durationSec }),
      ...(body.ranking !== undefined && { ranking: body.ranking }),
      ...(body.words !== undefined && { words: body.words }),
      ...(body.decoys !== undefined && { decoys: body.decoys }),
      ...(body.scene !== undefined && { scene: body.scene }),
      ...(body.completed !== undefined && { completed: body.completed }),
      ...(body.playersPerTeam !== undefined && { playersPerTeam: body.playersPerTeam }),
      ...(body.materials !== undefined && { materials: withIds(body.materials) }),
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

    if (Object.keys(patch).length === 0) return toGame(current, media(current.roomId));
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

  handle(routes.dealLineups, ({ roomId }) => {
    const rows = listGames(roomId);
    const { state } = live.of(roomId).snapshot();
    const onTv = gameOnTv(state) && 'gameId' in state ? state.gameId : null;
    const open = rows.filter((row) => !row.completed && row.id !== onTv);
    const room = db.select({ id: players.id, teamId: players.teamId }).from(players).where(eq(players.roomId, roomId)).all();
    const teamIds = [...new Set(room.flatMap((p) => (p.teamId ? [p.teamId] : [])))];
    const dealt = dealLineups({
      games: open.flatMap((row) => {
        const playersPerTeam = PlayersPerTeam.safeParse(row.playersPerTeam);
        return playersPerTeam.success ? [{ id: GameId.parse(row.id), playersPerTeam: playersPerTeam.data }] : [];
      }),
      rosters: teamIds.map((teamId) => ({ teamId: TeamId.parse(teamId), playerIds: room.filter((p) => p.teamId === teamId).map((p) => PlayerId.parse(p.id)) })),
      // Completed games count as turns already taken; a game everyone played counts for no one.
      played: rows.filter((row) => row.completed && row.participants).map((row) => row.participants!.map((id) => PlayerId.parse(id))),
    });
    db.transaction((tx) => {
      for (const [gameId, participants] of dealt) tx.update(games).set({ participants }).where(eq(games.id, gameId)).run();
    });
    realtime.changed(roomId, 'games');
    return listGames(roomId).map((row) => toGame(row, media(row.roomId)));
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
    return listGames(roomId).map((row) => toGame(row, media(row.roomId)));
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
