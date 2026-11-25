import { GalleryPhotoId, GameId, PlayerId, SuperCelebrationId, TeamId, type Player, type RouteDef, type RouteResponse, type UploadKind } from '@playgiving/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import type { z } from 'zod';
import { playerForSession, SESSION_COOKIE } from './auth/sessions.ts';
import { type Db, galleryPhotos, games, players, superCelebrations, teams } from '@playgiving/db';
import { toPlayer } from './db/mappers.ts';
import { HttpError, notFound } from './http-error.ts';
import { uploadKindOfRoute, type StoredUpload, type Uploads } from './media/uploads.ts';

type IdFor<P extends string> = P extends `/api/players/${string}`
  ? PlayerId
  : P extends `/api/teams/${string}`
    ? TeamId
    : P extends `/api/games/${string}`
      ? GameId
      : P extends `/api/super-celebrations/${string}`
        ? SuperCelebrationId
        : P extends `/api/gallery/${string}`
          ? GalleryPhotoId
          : never;

type BodyOf<R extends RouteDef> = R['body'] extends z.ZodType ? z.output<R['body']> : R['body'] extends 'multipart' ? StoredUpload : undefined;

export type Ctx<R extends RouteDef> = {
  req: FastifyRequest;
  reply: FastifyReply;
  user: R['auth'] extends 'public' ? Player | null : Player;
  /** The signed-in player's room. Null before login, which only public routes allow. */
  roomId: R['auth'] extends 'public' ? string | null : string;
  id: R['path'] extends `${string}:id${string}` ? IdFor<R['path']> : undefined;
  body: BodyOf<R>;
  query: R['query'] extends z.ZodType ? z.output<R['query']> : undefined;
};

export const OK = { ok: true } as const;

export type Handler<R extends RouteDef> = (ctx: Ctx<R>) => RouteResponse<R> | Promise<RouteResponse<R>>;
export type HandleOptions = { rateLimit?: { max: number; timeWindow: string } };
export type Handle = <const R extends RouteDef>(route: R, handler: Handler<R>, options?: HandleOptions) => void;

/** What an `:id` in a path names: its id format, the table it lives in, and what to call it when it is missing. */
function entityOf(path: string) {
  if (path.startsWith('/api/players/')) return { schema: PlayerId, table: players, name: 'Player' };
  if (path.startsWith('/api/teams/')) return { schema: TeamId, table: teams, name: 'Team' };
  if (path.startsWith('/api/super-celebrations/')) return { schema: SuperCelebrationId, table: superCelebrations, name: 'Celebration' };
  if (path.startsWith('/api/games/')) return { schema: GameId, table: games, name: 'Game' };
  if (path.startsWith('/api/gallery/')) return { schema: GalleryPhotoId, table: galleryPhotos, name: 'Photo' };
  throw new Error(`No table for the :id in ${path}`);
}

/**
 * The HTTP boundary. Every route goes through here, so auth, input parsing, upload
 * handling and response shaping are decided in one place and handlers only see typed data.
 */
export function createHandle(app: FastifyInstance, { db, uploads }: { db: Db; uploads: Uploads }): Handle {
  return (route, handler, options) => {
    const entity = route.path.includes(':id') ? entityOf(route.path) : null;
    const uploadKind: UploadKind | null = route.body === 'multipart' ? uploadKindOfRoute(route.path) : null;
    const bodySchema = route.body && route.body !== 'multipart' ? route.body : null;

    app.route({
      method: route.method,
      url: route.path,
      config: options?.rateLimit ? { rateLimit: options.rateLimit } : {},
      handler: async (req, reply) => {
        const playerRow = playerForSession(db, req.cookies[SESSION_COOKIE]);
        if (route.auth !== 'public' && !playerRow) throw new HttpError(401, 'Please log in first.');
        if (route.auth === 'admin' && playerRow?.role !== 'admin') throw new HttpError(403, 'Only the host can do that.');

        const roomId = playerRow?.roomId ?? null;
        let id: unknown;
        if (entity) {
          const parsed = entity.schema.safeParse((req.params as { id?: string }).id);
          if (!parsed.success) throw new HttpError(400, 'Invalid id.');
          // Another room's player, team, or game is as good as missing.
          const owner = db.select({ roomId: entity.table.roomId }).from(entity.table).where(eq(entity.table.id, parsed.data)).get();
          if (owner?.roomId !== roomId) throw notFound(entity.name);
          id = parsed.data;
        }

        let query: unknown;
        if (route.query) {
          const parsed = route.query.safeParse(req.query);
          if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid search.');
          query = parsed.data;
        }

        let body: unknown;
        let upload: StoredUpload | null = null;
        if (bodySchema) {
          const parsed = bodySchema.safeParse(req.body);
          if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? 'Invalid request.');
          body = parsed.data;
        } else if (uploadKind) {
          upload = await uploads.receive(req, uploadKind);
          body = upload;
        }

        let result: RouteResponse<typeof route>;
        try {
          result = await handler({
            req,
            reply,
            user: playerRow ? toPlayer(playerRow) : null,
            roomId,
            id,
            body,
            query,
          } as Ctx<typeof route>);
        } catch (error) {
          await uploads.remove(upload?.relPath);
          throw error;
        }
        return route.response.parse(result);
      },
    });
  };
}
