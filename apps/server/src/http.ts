import {
  GameId,
  PlayerId,
  TeamId,
  type Player,
  type RouteDef,
  type RouteResponse,
  type UploadKind,
} from '@playgiving/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { playerForSession, SESSION_COOKIE } from './auth/sessions.ts';
import type { Db } from './db/client.ts';
import { toPlayer } from './db/mappers.ts';
import { HttpError } from './http-error.ts';
import { uploadKindOfRoute, type StoredUpload, type Uploads } from './media/uploads.ts';

type IdFor<P extends string> = P extends `/api/players/${string}`
  ? PlayerId
  : P extends `/api/teams/${string}`
    ? TeamId
    : P extends `/api/games/${string}`
      ? GameId
      : never;

type BodyOf<R extends RouteDef> = R['body'] extends z.ZodType
  ? z.output<R['body']>
  : R['body'] extends 'multipart'
    ? StoredUpload
    : undefined;

export type Ctx<R extends RouteDef> = {
  req: FastifyRequest;
  reply: FastifyReply;
  user: R['auth'] extends 'public' ? Player | null : Player;
  id: R['path'] extends `${string}:id${string}` ? IdFor<R['path']> : undefined;
  body: BodyOf<R>;
};

export const OK = { ok: true } as const;

export type Handler<R extends RouteDef> = (ctx: Ctx<R>) => RouteResponse<R> | Promise<RouteResponse<R>>;
export type HandleOptions = { rateLimit?: { max: number; timeWindow: string } };
export type Handle = <const R extends RouteDef>(route: R, handler: Handler<R>, options?: HandleOptions) => void;

const idSchemaFor = (path: string): z.ZodType =>
  path.startsWith('/api/players/') ? PlayerId : path.startsWith('/api/teams/') ? TeamId : GameId;

/**
 * The HTTP boundary. Every route goes through here, so auth, input parsing, upload
 * handling and response shaping are decided in one place and handlers only see typed data.
 */
export function createHandle(app: FastifyInstance, { db, uploads }: { db: Db; uploads: Uploads }): Handle {
  return (route, handler, options) => {
    const hasId = route.path.includes(':id');
    const idSchema = hasId ? idSchemaFor(route.path) : null;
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

        let id: unknown;
        if (idSchema) {
          const parsed = idSchema.safeParse((req.params as { id?: string }).id);
          if (!parsed.success) throw new HttpError(400, 'Invalid id.');
          id = parsed.data;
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
            id,
            body,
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
