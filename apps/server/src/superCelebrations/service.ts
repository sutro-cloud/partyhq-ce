import { randomUUID } from 'node:crypto';
import {
  PlayerId,
  SUPER_CELEBRATION_SECONDS,
  SuperCelebrationId,
  type CreateSuperCelebrationBody,
  type Player,
  type SuperCelebration,
  type SuperCelebrationOnAir,
  type SuperCelebrationState,
  msg,
  SUPER_CELEBRATIONS_MAX,
  SUPER_CELEBRATIONS_PER_PLAYER_MAX,
} from '@playgiving/shared';
import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { z } from 'zod';
import { type Db, players, superCelebrations, teams } from '@playgiving/db';
import { kvGet, kvSet } from '../db/kv.ts';
import { uploadUrl } from '../db/mappers.ts';
import { HttpError } from '../http-error.ts';
import type { Image } from '../avatar/providers.ts';
import type { Uploads } from '../media/uploads.ts';
import type { Realtime } from '../realtime/socket.ts';
import { readSettings } from '../settings/store.ts';
import { buildCelebrationPrompt } from './prompt.ts';
import { VideoFailure, type VideoMaker } from './omni.ts';

type Row = typeof superCelebrations.$inferSelect;
type CreateBody = z.output<typeof CreateSuperCelebrationBody>;

const ON_AIR_KEY = 'superCelebrationsOnAir';
/** Set while the host has paused super celebrations on the TV, from the remote. */
const PAUSED_KEY = 'superCelebrationsPaused';
/** The TVs hear about a booking and load the video before it starts. */
const LEAD_MS = 2000;
/** A breath between two celebrations booked back to back. */
const GAP_MS = 1000;

const Booking = z.object({ id: z.string(), startsAt: z.number(), endsAt: z.number() });
type Booking = z.infer<typeof Booking>;
const Bookings = z.array(Booking).catch([]);

type Deps = {
  db: Db;
  uploads: Uploads;
  realtime: Realtime;
  /** The room's video AI, from its owner's Gemini key; null leaves super celebrations unavailable there. */
  makerFor: (roomId: string) => VideoMaker | null;
  /** How many videos are made at once across every room; the rest wait in line. */
  concurrency: number;
  /** Whether a room's TV is showing a game, its detail screen included, which a video taking over would break up. */
  gameOnTv: (roomId: string) => boolean;
  now?: () => number;
};

/**
 * A still of a character on white, the way the video AI takes one. `frame` picks a frame of an animated picture:
 * the avatar's first, or the middle of a reaction, where its expression is strongest.
 */
async function referenceOf(uploads: Uploads, relPath: string, frame: 'first' | 'middle' = 'first'): Promise<Image> {
  const bytes = await uploads.read(relPath);
  const page = frame === 'middle' ? Math.floor(((await sharp(bytes).metadata()).pages ?? 1) / 2) : 0;
  const still = await sharp(bytes, { page }).flatten({ background: '#ffffff' }).resize(1024, 1024, { fit: 'contain', background: '#ffffff' }).png().toBuffer();
  return { bytes: still, mime: 'image/png' };
}

/**
 * How many images each character gets: the avatar, then expressive reactions. Omni's docs allow 3 per character and
 * 6 in all, but in practice it rejected 6 at once (INVALID_ARGUMENT, tested 2026-11-25) and took 4, so two characters
 * get 2 each and one character gets 3.
 */
const imagesPerStar = (stars: number) => (stars === 1 ? 3 : 2);
/** The reactions shown beside the avatar, best first: a celebration wants the happy faces. */
const REFERENCE_REACTIONS = ['cheer', 'laugh', 'dance', 'love', 'flex', 'taunt'] as const;

/** One character's reference images: their avatar, then the middle frames of their reaction faces, `count` in all. */
async function referencesOf(uploads: Uploads, star: typeof players.$inferSelect, count: number): Promise<Image[]> {
  const reactions = REFERENCE_REACTIONS.flatMap((kind) => star.reactionFaces[kind] ?? []).slice(0, count - 1);
  return Promise.all([referenceOf(uploads, star.avatarPath!), ...reactions.map((relPath) => referenceOf(uploads, relPath, 'middle'))]);
}

/** Insertion order: first come, first served, even for requests made in the same millisecond. */
const FIRST_COME = asc(sql`rowid`);

const message = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 300);

/**
 * Super celebrations: a player picks one or two characters from the party and describes a scene,
 * and the video AI films them celebrating in it, in the avatars' art style. The rows are the queue, so it survives a
 * restart; a ready video can then be booked on the TV, where bookings play one after another.
 */
export class SuperCelebrationService {
  /** Rows being made right now, across every room. */
  private readonly active = new Set<string>();
  private readonly now: () => number;
  /** Set when the server shuts down: jobs still running leave their rows as they are, for the next start to resume. */
  private stopped = false;

  constructor(private readonly deps: Deps) {
    this.now = deps.now ?? (() => Date.now());
  }

  stop(): void {
    this.stopped = true;
  }

  available(roomId: string): boolean {
    return this.deps.makerFor(roomId) !== null;
  }

  /** Starts what can start now: after a room gets its Gemini key back, its waiting requests can go. */
  wake(): void {
    this.pump();
  }

  /** Puts jobs a restart interrupted back on track, then starts the line moving. */
  resume(): void {
    const { db } = this.deps;
    const interrupted = db.select().from(superCelebrations).where(eq(superCelebrations.status, 'generating')).all();
    for (const row of interrupted) {
      if (row.operation && this.deps.makerFor(row.roomId)) this.start(row);
      else db.update(superCelebrations).set({ status: 'queued' }).where(eq(superCelebrations.id, row.id)).run();
    }
    this.pump();
  }

  state(roomId: string, user: Player): SuperCelebrationState {
    const { db } = this.deps;
    const mine =
      user.role === 'admin' ? eq(superCelebrations.roomId, roomId) : and(eq(superCelebrations.roomId, roomId), eq(superCelebrations.playerId, user.id));
    const rows = db.select().from(superCelebrations).where(mine).orderBy(desc(superCelebrations.createdAt)).all();
    const line = this.line();
    return {
      enabled: readSettings(db, roomId).superCelebrations,
      available: this.available(roomId),
      paused: this.paused(roomId),
      items: rows.map((row) => this.toApi(row, line)),
      onAir: this.onAir(roomId),
    };
  }

  create(roomId: string, user: Player, { prompt, cast }: CreateBody): SuperCelebration {
    const { db, realtime } = this.deps;
    this.requireOn(roomId);
    const stars = db.select().from(players).where(inArray(players.id, cast)).all();
    for (const id of cast) {
      const star = stars.find((p) => p.id === id);
      if (star?.roomId !== roomId) throw new HttpError(400, msg('pickFromParty'));
      if (!star.avatarPath) throw new HttpError(409, msg('starNoCharacter', { name: star.name }));
    }
    const busy = db
      .select({ id: superCelebrations.id })
      .from(superCelebrations)
      .where(and(eq(superCelebrations.playerId, user.id), inArray(superCelebrations.status, ['queued', 'generating'])))
      .get();
    if (busy) throw new HttpError(409, msg('celebrationInProgress'));
    const { n: yours } = db.select({ n: count() }).from(superCelebrations).where(eq(superCelebrations.playerId, user.id)).get()!;
    if (yours >= SUPER_CELEBRATIONS_PER_PLAYER_MAX) throw new HttpError(409, msg('celebrationsYoursFull', { max: SUPER_CELEBRATIONS_PER_PLAYER_MAX }));
    const { n } = db.select({ n: count() }).from(superCelebrations).where(eq(superCelebrations.roomId, roomId)).get()!;
    if (n >= SUPER_CELEBRATIONS_MAX) throw new HttpError(409, msg('celebrationsFull', { max: SUPER_CELEBRATIONS_MAX }));

    const row = db
      .insert(superCelebrations)
      .values({ id: randomUUID(), roomId, playerId: user.id, cast, prompt, status: 'queued', createdAt: this.now() })
      .returning()
      .get();
    realtime.changed(roomId, 'superCelebrations');
    this.pump();
    return this.toApi(db.select().from(superCelebrations).where(eq(superCelebrations.id, row.id)).get() ?? row, this.line());
  }

  /** Cancels a queued request, or deletes a finished or failed one. A video being made has been paid for, so it finishes. */
  async remove(roomId: string, user: Player, id: string): Promise<void> {
    const { db, uploads, realtime } = this.deps;
    const row = this.requireOwn(roomId, user, id);
    if (row.status === 'generating') throw new HttpError(409, msg('cantStopGenerating'));
    db.delete(superCelebrations).where(eq(superCelebrations.id, id)).run();
    this.saveBookings(
      roomId,
      this.bookings(roomId).filter((b) => b.id !== id),
    );
    await uploads.remove(row.videoPath);
    // A cancelled request moves everyone behind it up the line, in every room.
    if (row.status === 'queued') realtime.changedEverywhere('superCelebrations');
    else realtime.changed(roomId, 'superCelebrations');
  }

  /** Books a ready video on the TV after whatever is booked already. */
  show(roomId: string, user: Player, id: string): SuperCelebrationState {
    const row = this.requireOwn(roomId, user, id);
    this.requireOn(roomId);
    if (row.status !== 'ready' || !row.durationMs) throw new HttpError(409, msg('videoNotReady'));
    if (this.paused(roomId)) throw new HttpError(409, msg('celebrationsPaused'));
    if (this.deps.gameOnTv(roomId)) throw new HttpError(409, msg('gameOnTv'));
    const bookings = this.bookings(roomId);
    if (bookings.some((b) => b.id === id)) throw new HttpError(409, msg('alreadyLinedUp'));
    const at = this.now();
    const startsAt = Math.max(at + LEAD_MS, ...bookings.map((b) => b.endsAt + GAP_MS));
    this.saveBookings(roomId, [...bookings, { id, startsAt, endsAt: startsAt + row.durationMs }]);
    this.deps.realtime.changed(roomId, 'superCelebrations');
    return this.state(roomId, user);
  }

  /** Takes every booking off the TV, the one playing included: a game is up, and the TV is the game's now. */
  clearOnAir(roomId: string): void {
    if (this.bookings(roomId).length === 0) return;
    this.saveBookings(roomId, []);
    this.deps.realtime.changed(roomId, 'superCelebrations');
  }

  /**
   * Pauses super celebrations on the TV when they get to be too much, taking off whatever plays or waits, or lets them
   * back on. Guests can still make videos meanwhile; only sending them to the TV waits.
   */
  setPaused(roomId: string, user: Player, paused: boolean): SuperCelebrationState {
    kvSet(this.deps.db, roomId, PAUSED_KEY, paused);
    if (paused) this.saveBookings(roomId, []);
    this.deps.realtime.changed(roomId, 'superCelebrations');
    return this.state(roomId, user);
  }

  private paused(roomId: string): boolean {
    return kvGet(this.deps.db, roomId, PAUSED_KEY) === true;
  }

  /** Takes what is playing off the TV; everything booked after it moves up. */
  skip(roomId: string, user: Player): SuperCelebrationState {
    const at = this.now();
    let next = at + GAP_MS;
    const rest = this.bookings(roomId)
      .filter((b) => b.startsAt > at)
      .map((b) => {
        const moved = { id: b.id, startsAt: next, endsAt: next + (b.endsAt - b.startsAt) };
        next = moved.endsAt + GAP_MS;
        return moved;
      });
    this.saveBookings(roomId, rest);
    this.deps.realtime.changed(roomId, 'superCelebrations');
    return this.state(roomId, user);
  }

  /** The video files of a player about to be deleted, whose rows go with them. */
  filesOf(playerId: string): string[] {
    return this.deps.db
      .select({ videoPath: superCelebrations.videoPath })
      .from(superCelebrations)
      .where(eq(superCelebrations.playerId, playerId))
      .all()
      .flatMap((row) => (row.videoPath ? [row.videoPath] : []));
  }

  private requireOn(roomId: string): void {
    if (!this.available(roomId)) throw new HttpError(409, msg('needsGeminiKey'));
    if (!readSettings(this.deps.db, roomId).superCelebrations) throw new HttpError(409, msg('celebrationsOff'));
  }

  private requireOwn(roomId: string, user: Player, id: string): Row {
    const parsed = SuperCelebrationId.safeParse(id);
    const row = parsed.success ? this.deps.db.select().from(superCelebrations).where(eq(superCelebrations.id, parsed.data)).get() : undefined;
    if (!row || row.roomId !== roomId) throw new HttpError(404, msg('celebrationNotFound'));
    if (user.role !== 'admin' && row.playerId !== user.id) throw new HttpError(403, msg('notYourCelebration'));
    return row;
  }

  /** Every queued id, oldest first, across every room: a request's place in it is how many wait ahead. */
  private line(): string[] {
    return this.deps.db
      .select({ id: superCelebrations.id })
      .from(superCelebrations)
      .where(eq(superCelebrations.status, 'queued'))
      .orderBy(FIRST_COME)
      .all()
      .map((row) => row.id);
  }

  private toApi(row: Row, line: string[]): SuperCelebration {
    const job: SuperCelebration['job'] =
      row.status === 'queued'
        ? { status: 'queued', ahead: Math.max(0, line.indexOf(row.id)) }
        : row.status === 'ready' && row.videoPath && row.durationMs
          ? { status: 'ready', videoUrl: uploadUrl(row.videoPath)!, durationMs: row.durationMs }
          : row.status === 'generating'
            ? { status: 'generating' }
            : { status: 'failed', error: row.error ?? 'celebrationFailed', blocked: row.blocked };
    return {
      id: SuperCelebrationId.parse(row.id),
      playerId: PlayerId.parse(row.playerId),
      cast: row.cast.map((id) => PlayerId.parse(id)),
      prompt: row.prompt,
      createdAt: row.createdAt,
      job,
    };
  }

  /** Bookings that have not ended yet. */
  private bookings(roomId: string): Booking[] {
    const at = this.now();
    return Bookings.parse(kvGet(this.deps.db, roomId, ON_AIR_KEY)).filter((b) => b.endsAt > at);
  }

  private saveBookings(roomId: string, bookings: Booking[]): void {
    kvSet(this.deps.db, roomId, ON_AIR_KEY, bookings);
  }

  private onAir(roomId: string): SuperCelebrationOnAir[] {
    const bookings = this.bookings(roomId);
    if (bookings.length === 0) return [];
    const rows = new Map(
      this.deps.db
        .select()
        .from(superCelebrations)
        .where(
          inArray(
            superCelebrations.id,
            bookings.map((b) => b.id),
          ),
        )
        .all()
        .map((row) => [row.id, row]),
    );
    // A video deleted after it was booked simply drops out.
    return bookings.flatMap((b) => {
      const row = rows.get(b.id);
      return row?.videoPath
        ? [
            {
              id: SuperCelebrationId.parse(row.id),
              cast: row.cast.map((id) => PlayerId.parse(id)),
              videoUrl: uploadUrl(row.videoPath)!,
              startsAt: b.startsAt,
              endsAt: b.endsAt,
            },
          ]
        : [];
    });
  }

  /** Starts the oldest queued requests while there are free slots. */
  private pump(): void {
    const { db, realtime, concurrency } = this.deps;
    if (this.stopped) return;
    let moved = false;
    // A room whose owner took the Gemini key away keeps its requests in line until a key is back.
    const waiting = db.select().from(superCelebrations).where(eq(superCelebrations.status, 'queued')).orderBy(FIRST_COME).all();
    for (const next of waiting) {
      if (this.active.size >= concurrency) break;
      if (!this.deps.makerFor(next.roomId)) continue;
      db.update(superCelebrations).set({ status: 'generating', error: null }).where(eq(superCelebrations.id, next.id)).run();
      this.start({ ...next, status: 'generating' });
      moved = true;
    }
    // Everyone still in line, in any room, just moved up.
    if (moved) realtime.changedEverywhere('superCelebrations');
  }

  private start(row: Row): void {
    this.active.add(row.id);
    void this.make(row).finally(() => {
      this.active.delete(row.id);
      this.pump();
    });
  }

  private async make(row: Row): Promise<void> {
    const { db, uploads, realtime } = this.deps;
    let videoPath: string | null = null;
    try {
      const maker = this.deps.makerFor(row.roomId);
      if (!maker) throw new Error('needsGeminiKey');
      let operation = row.operation;
      if (!operation) {
        operation = await maker.submit(await this.request(row));
        if (this.stopped) return;
        db.update(superCelebrations).set({ operation }).where(eq(superCelebrations.id, row.id)).run();
      }
      const mp4 = await maker.collect(operation);
      if (this.stopped) return;
      videoPath = await uploads.save('video', mp4, 'video/mp4');
      const done = db
        .update(superCelebrations)
        .set({ status: 'ready', videoPath, durationMs: SUPER_CELEBRATION_SECONDS * 1000, operation: null })
        .where(and(eq(superCelebrations.id, row.id), eq(superCelebrations.status, 'generating')))
        .returning()
        .get();
      // Kept only if the request still exists: its player may have been deleted meanwhile.
      if (done) videoPath = null;
    } catch (error) {
      if (this.stopped) return;
      db.update(superCelebrations)
        .set({ status: 'failed', error: message(error), blocked: error instanceof VideoFailure && error.blocked, operation: null })
        .where(and(eq(superCelebrations.id, row.id), eq(superCelebrations.status, 'generating')))
        .run();
    } finally {
      await uploads.remove(videoPath);
      if (!this.stopped) realtime.changed(row.roomId, 'superCelebrations');
    }
  }

  private async request(row: Row) {
    const { db, uploads } = this.deps;
    const found = db.select().from(players).where(inArray(players.id, row.cast)).all();
    // In the order they were picked; anyone deleted, or left without a character, since the request drops out.
    const stars = row.cast.flatMap((id) => found.filter((p) => p.id === id && p.avatarPath));
    if (stars.length === 0) throw new Error('celebrationNobodyLeft');
    const imagesByStar = await Promise.all(stars.map((p) => referencesOf(uploads, p, imagesPerStar(stars.length))));
    const teamIds = stars.flatMap((p) => (p.teamId ? [p.teamId] : []));
    const colors = new Map(
      teamIds.length
        ? db
            .select({ id: teams.id, color: teams.color })
            .from(teams)
            .where(inArray(teams.id, teamIds))
            .all()
            .map((t) => [t.id, t.color])
        : [],
    );
    const cast = stars.map((p, i) => ({ name: p.name, teamColor: (p.teamId && colors.get(p.teamId)) || null, images: imagesByStar[i]!.length }));
    // Grouped by character, in the order picked: the prompt says which images are whose.
    return { prompt: buildCelebrationPrompt({ stars: cast, scene: row.prompt }), references: imagesByStar.flat() };
  }
}
