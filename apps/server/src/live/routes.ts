import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';
import { HttpError } from '../http-error.ts';

export function registerLiveRoutes({ live, handle }: Deps): void {
  handle(routes.getLive, () => live.snapshot());

  handle(routes.liveCommand, ({ body }) => {
    const result = live.command(body);
    if (!result.ok) throw new HttpError(409, result.error);
    return live.snapshot();
  });
}
