import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { HttpError } from '../http-error.ts';

export function registerLiveRoutes({ live, handle }: Deps): void {
  handle(routes.getLive, ({ roomId }) => live.of(roomId).snapshot());

  handle(routes.liveCommand, ({ body, roomId }) => {
    const show = live.of(roomId);
    const result = show.command(body);
    if (!result.ok) throw new HttpError(409, result.error);
    return show.snapshot();
  });
}
