import { isAcceptedUpload, REACTION_KEYS, type ReactionKind, msg } from '@playgiving/shared';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { type Db, players } from '@playgiving/db';
import type { PlayerRow } from '../db/mappers.ts';
import { HttpError } from '../http-error.ts';
import type { Uploads } from '../media/uploads.ts';
import type { Realtime } from '../realtime/socket.ts';
import { HeadSheets } from './heads.ts';
import { DEFAULT_AVATAR_STYLE } from './prompt.ts';
import type { GenerateAvatar } from './providers.ts';
import { AvatarStyle, preparePhoto } from './style.ts';

/** Reaction faces are drawn in the background; this caps how many provider calls run at once. */
const REACTION_CONCURRENCY = 4;

type ReactionJob = { roomId: string; playerId: string; kind: ReactionKind; avatarPath: string };
const jobKey = ({ playerId, kind, avatarPath }: ReactionJob) => `${playerId}:${kind}:${avatarPath}`;

type Deps = {
  db: Db;
  uploads: Uploads;
  realtime: Realtime;
  /** The room's image AI, from its owner's OpenAI key; null leaves AI avatars off there. */
  generatorFor: (roomId: string) => GenerateAvatar | null;
  prompt: string | null;
};

export class AvatarService {
  readonly style: AvatarStyle;
  readonly heads: HeadSheets;
  private readonly reactionQueue: ReactionJob[] = [];
  /** Queued or running jobs, so pressing the button twice never pays for the same face twice. */
  private readonly drawing = new Set<string>();
  private reactionsRunning = 0;

  constructor(private readonly deps: Deps) {
    this.style = new AvatarStyle(deps.db, deps.uploads);
    this.heads = new HeadSheets(deps.uploads);
  }

  /** Draws every head sheet a screen could ask for, one at a time in the background, so none is drawn mid-show. */
  warmAllHeads(): void {
    const sources = this.deps.db
      .select()
      .from(players)
      .all()
      .flatMap((p) => [p.avatarPath ?? p.photoPath, ...Object.values(p.reactionFaces)])
      .filter((source): source is string => Boolean(source && HeadSheets.sourceOf(`/uploads/${source}`)));
    void sources.reduce<Promise<void>>(
      (done, source) =>
        done.then(() =>
          this.heads.get(source).then(
            () => {},
            () => {},
          ),
        ),
      this.heads.removeStale(),
    );
  }

  /** Makes a player's current avatar the style every later avatar copies, or clears it with null. */
  async useStyleOf(roomId: string, playerId: string | null): Promise<void> {
    if (playerId === null) {
      await this.style.clear(roomId);
    } else {
      const player = this.deps.db
        .select()
        .from(players)
        .where(and(eq(players.id, playerId), eq(players.roomId, roomId)))
        .get();
      if (!player) throw new HttpError(404, msg('playerNotFound'));
      if (!player.avatarPath) throw new HttpError(409, msg('playerNoAvatar'));
      await this.style.adopt(roomId, await this.deps.uploads.read(player.avatarPath));
    }
    this.deps.realtime.changed(roomId, 'avatarStyle');
  }

  /** A restart kills in-flight provider calls, so their jobs would otherwise spin forever. */
  failInterruptedJobs(): void {
    this.deps.db.update(players).set({ avatarJobStatus: 'failed', avatarJobError: 'avatarInterrupted' }).where(eq(players.avatarJobStatus, 'generating')).run();
  }

  /** Marks the job as generating and returns at once. The provider call finishes in the background. */
  start(playerId: string, instructions?: string): PlayerRow {
    const { db, realtime } = this.deps;
    const player = db.select().from(players).where(eq(players.id, playerId)).get();
    if (!player) throw new HttpError(404, msg('playerNotFound'));
    if (!player.photoPath) throw new HttpError(409, msg('uploadPhotoFirst'));
    const generate = this.deps.generatorFor(player.roomId);
    if (!generate) throw new HttpError(409, msg('noAiProviderForAvatar'));
    if (player.avatarJobStatus === 'generating') throw new HttpError(409, msg('avatarAlreadyGenerating'));

    const updated = db.update(players).set({ avatarJobStatus: 'generating', avatarJobError: null }).where(eq(players.id, playerId)).returning().get();
    realtime.changed(player.roomId, 'players');
    void this.run(player.roomId, playerId, player.photoPath, generate, instructions);
    return updated;
  }

  /**
   * Queues every reaction face the player is missing, drawn from their current avatar, and returns
   * at once. Faces arrive one by one as `data:changed` for players.
   */
  startReactions(playerId: string): PlayerRow {
    const { db } = this.deps;
    const player = db.select().from(players).where(eq(players.id, playerId)).get();
    if (!player) throw new HttpError(404, msg('playerNotFound'));
    if (!player.avatarPath) throw new HttpError(409, msg('makeAvatarFirst'));
    if (!this.deps.generatorFor(player.roomId)) throw new HttpError(409, msg('noAiProviderForFaces'));
    for (const kind of REACTION_KEYS) {
      if (!player.reactionFaces[kind]) this.queueReaction({ roomId: player.roomId, playerId, kind, avatarPath: player.avatarPath });
    }
    return player;
  }

  /**
   * A new avatar makes the old reaction faces wrong. Callers clear the column in the same update
   * that changes the avatar; this deletes the files and drops queued faces for the old avatar.
   */
  async forgetReactions(player: PlayerRow): Promise<void> {
    for (let i = this.reactionQueue.length - 1; i >= 0; i--) {
      const job = this.reactionQueue[i]!;
      if (job.playerId === player.id) {
        this.reactionQueue.splice(i, 1);
        this.drawing.delete(jobKey(job));
      }
    }
    await Promise.all(Object.values(player.reactionFaces).map((path) => this.deps.uploads.remove(path)));
  }

  private queueReaction(job: ReactionJob): void {
    if (this.drawing.has(jobKey(job))) return;
    this.drawing.add(jobKey(job));
    this.reactionQueue.push(job);
    this.pumpReactions();
  }

  private pumpReactions(): void {
    while (this.reactionsRunning < REACTION_CONCURRENCY && this.reactionQueue.length > 0) {
      const job = this.reactionQueue.shift()!;
      this.reactionsRunning++;
      void this.drawReaction(job).finally(() => {
        this.reactionsRunning--;
        this.drawing.delete(jobKey(job));
        this.pumpReactions();
      });
    }
  }

  private async drawReaction(job: ReactionJob): Promise<void> {
    const { db, uploads, realtime } = this.deps;
    let saved: string | null = null;
    try {
      // Asked again now: the owner may have removed the key since the face was queued.
      const generate = this.deps.generatorFor(job.roomId);
      if (!generate) return;
      const still = await sharp(await uploads.read(job.avatarPath))
        .resize(512, 512, { fit: 'cover' })
        .png()
        .toBuffer();
      const image = await generate({ photo: { bytes: still, mime: 'image/png' }, reference: null, style: '', reaction: job.kind });
      if (!isAcceptedUpload('avatar', image.mime)) throw new Error(`The provider returned an unsupported image type (${image.mime}).`);
      saved = await uploads.save('avatar', image.bytes, image.mime);
      const current = db.select().from(players).where(eq(players.id, job.playerId)).get();
      // The player was deleted or got a new avatar while the provider worked: this face no longer matches.
      if (current?.avatarPath !== job.avatarPath) return;
      const previous = current.reactionFaces[job.kind];
      db.update(players)
        .set({ reactionFaces: { ...current.reactionFaces, [job.kind]: saved } })
        .where(eq(players.id, job.playerId))
        .run();
      this.heads.warm(saved);
      saved = null;
      await uploads.remove(previous);
      realtime.changed(current.roomId, 'players');
    } catch (error) {
      console.warn(`Reaction face "${job.kind}" for player ${job.playerId} failed:`, error instanceof Error ? error.message : error);
    } finally {
      await uploads.remove(saved);
    }
  }

  private async run(roomId: string, playerId: string, photoPath: string, generate: GenerateAvatar, instructions?: string): Promise<void> {
    const { db, uploads, realtime } = this.deps;
    let avatarPath: string | null = null;
    try {
      const photo = await preparePhoto(await uploads.read(photoPath));
      const reference = await this.style.reference(roomId);
      const image = await generate({ photo, reference, style: this.deps.prompt ?? DEFAULT_AVATAR_STYLE, instructions });
      if (!isAcceptedUpload('avatar', image.mime)) throw new Error(`The provider returned an unsupported image type (${image.mime}).`);
      avatarPath = await uploads.save('avatar', image.bytes, image.mime);
      if (!reference && !(await this.style.reference(roomId))) {
        await this.style.adopt(roomId, image.bytes);
        realtime.changed(roomId, 'avatarStyle');
      }

      const current = db.select().from(players).where(eq(players.id, playerId)).get();
      if (current?.avatarJobStatus === 'generating') {
        db.update(players).set({ avatarPath, avatarJobStatus: 'idle', avatarJobError: null, reactionFaces: {} }).where(eq(players.id, playerId)).run();
        const newAvatar = avatarPath;
        avatarPath = null;
        this.heads.warm(newAvatar);
        await Promise.all([uploads.remove(current.avatarPath), this.forgetReactions(current)]);
        for (const kind of REACTION_KEYS) this.queueReaction({ roomId, playerId, kind, avatarPath: newAvatar });
      } else {
        // The player was deleted, or the host uploaded an avatar by hand, while the provider worked.
        await uploads.remove(avatarPath);
      }
    } catch (error) {
      await uploads.remove(avatarPath);
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 300);
      db.update(players)
        .set({ avatarJobStatus: 'failed', avatarJobError: message })
        .where(and(eq(players.id, playerId), eq(players.avatarJobStatus, 'generating')))
        .run();
    } finally {
      realtime.changed(roomId, 'players');
    }
  }
}
