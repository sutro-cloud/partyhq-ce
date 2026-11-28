import { routes } from '@playgiving/shared';
import type { Deps } from '../deps.ts';

export function registerTranslationRoutes({ handle, translations }: Deps): void {
  handle(routes.getTranslationStatus, ({ roomId }) => translations.status(roomId));
  handle(routes.runTranslations, ({ roomId }) => {
    void translations.run(roomId);
    return translations.status(roomId);
  });
}
