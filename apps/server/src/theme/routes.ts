import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';

export function registerThemeRoutes({ handle, themes }: Deps): void {
  handle(routes.getTheme, () => themes.state());
  handle(routes.setTheme, ({ body }) => themes.setActive(body.active));
  handle(routes.generateTheme, ({ body }) => themes.generate(body.prompt));
}
