import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';

export function registerThemeRoutes({ handle, themes }: Deps): void {
  handle(routes.getTheme, ({ roomId }) => themes.state(roomId));
  handle(routes.setTheme, ({ body, roomId }) => themes.setActive(roomId, body.active));
  handle(routes.generateTheme, ({ body, roomId }) => themes.generate(roomId, body.prompt));
}
