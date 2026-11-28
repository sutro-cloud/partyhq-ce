import { rooms, type Db } from '@playgiving/db';
import { issueMessage, msg, type RouteDef, type RouteResponse } from '@playgiving/shared';
import { and, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { HttpError } from '../http-error.ts';
import { accountForSession, SESSION_COOKIE, type AccountRow } from './accounts.ts';

export type Ctx<R extends RouteDef> = {
  req: FastifyRequest;
  reply: FastifyReply;
  account: R['auth'] extends 'public' ? AccountRow | null : AccountRow;
  /** One of the account's own rooms, for routes with `:id`. */
  roomId: R['path'] extends `${string}:id${string}` ? string : undefined;
  body: R['body'] extends z.ZodType ? z.output<R['body']> : undefined;
};

export type Handler<R extends RouteDef> = (ctx: Ctx<R>) => RouteResponse<R> | Promise<RouteResponse<R>>;
export type HandleOptions = { rateLimit?: { max: number; timeWindow: string } };
export type Handle = <const R extends RouteDef>(route: R, handler: Handler<R>, options?: HandleOptions) => void;

/** The admin portal's HTTP boundary: sign-in, room ownership, and body parsing are decided here, so handlers get typed data. */
export function createPortalHandle(app: FastifyInstance, db: Db): Handle {
  return (route, handler, options) => {
    const bodySchema = route.body && route.body !== 'multipart' ? route.body : null;
    app.route({
      method: route.method,
      url: route.path,
      config: options?.rateLimit ? { rateLimit: options.rateLimit } : {},
      handler: async (req, reply) => {
        const account = accountForSession(db, req.cookies[SESSION_COOKIE]);
        if (route.auth !== 'public' && !account) throw new HttpError(401, msg('adminSignInFirst'));

        let roomId: string | undefined;
        if (route.path.includes(':id')) {
          const id = (req.params as { id?: string }).id ?? '';
          // Another account's room, or one being deleted, is as good as missing.
          const owned = db
            .select({ id: rooms.id })
            .from(rooms)
            .where(and(eq(rooms.id, id), eq(rooms.ownerAccountId, account!.id), isNull(rooms.deletedAt)))
            .get();
          if (!owned) throw new HttpError(404, msg('adminRoomNotFound'));
          roomId = owned.id;
        }

        let body: unknown;
        if (bodySchema) {
          const parsed = bodySchema.safeParse(req.body);
          if (!parsed.success) throw new HttpError(400, issueMessage(parsed.error.issues[0]?.message));
          body = parsed.data;
        }
        const result = await handler({ req, reply, account, roomId, body } as Ctx<typeof route>);
        return route.response.parse(result);
      },
    });
  };
}
