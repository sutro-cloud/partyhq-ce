import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { OK } from '../http.ts';

export function registerSuperCelebrationRoutes({ handle, superCelebrations }: Deps): void {
  handle(routes.getSuperCelebrations, ({ roomId, user }) => superCelebrations.state(roomId, user));
  handle(routes.createSuperCelebration, ({ roomId, user, body }) => superCelebrations.create(roomId, user, body), {
    rateLimit: { max: 10, timeWindow: '1 minute' },
  });
  handle(routes.deleteSuperCelebration, async ({ roomId, user, id }) => {
    await superCelebrations.remove(roomId, user, id);
    return OK;
  });
  handle(routes.showSuperCelebration, ({ roomId, user, id }) => superCelebrations.show(roomId, user, id));
  handle(routes.skipSuperCelebration, ({ roomId, user }) => superCelebrations.skip(roomId, user));
  handle(routes.pauseSuperCelebrations, ({ roomId, user, body }) => superCelebrations.setPaused(roomId, user, body.paused));
}
