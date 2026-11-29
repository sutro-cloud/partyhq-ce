import { APP_ICON_PX, APP_NAME, homeScreenLook, PARTY_HQ_HOME_SCREEN, routes, type WebManifest } from '@playgiving/shared';
import type { Deps } from '../deps.ts';

export function registerThemeRoutes({ handle, themes }: Deps): void {
  const themeOf = (roomId: string | null) => (roomId ? themes.state(roomId) : themes.defaults());
  handle(routes.getTheme, ({ roomId }) => themeOf(roomId));
  handle(routes.setTheme, ({ body, roomId }) => themes.setActive(roomId, body.active));
  handle(routes.generateTheme, ({ body, roomId }) => themes.generate(roomId, body.prompt));
  handle(routes.clearCustomTheme, ({ roomId }) => themes.clear(roomId));
  handle(routes.setCustomThemeColors, ({ body, roomId }) => themes.setColors(roomId, body));
  handle(routes.resetCustomThemeColors, ({ roomId }) => themes.resetColors(roomId));

  handle(routes.getAppManifest, ({ roomId }): WebManifest => {
    // Before anyone is in a room, the app is PartyHQ itself; in a room, it wears the room's theme and title.
    const theme = themeOf(roomId);
    const { icons, themeColor, backgroundColor } = roomId ? homeScreenLook(theme) : PARTY_HQ_HOME_SCREEN;
    const name = roomId ? theme.title : APP_NAME;
    const icon = (kind: 'any' | 'maskable') => ({ src: icons[kind], sizes: `${APP_ICON_PX[kind]}x${APP_ICON_PX[kind]}`, type: 'image/png', purpose: kind });
    return {
      // Each room its own app, so adding a second room to a phone does not replace the first.
      id: roomId ? `/?room=${roomId}` : '/',
      name,
      short_name: name,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: backgroundColor,
      theme_color: themeColor,
      icons: [icon('any'), icon('maskable')],
    };
  });
}
