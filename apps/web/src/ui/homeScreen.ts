import { APP_NAME, homeScreenLook, PARTY_HQ_HOME_SCREEN } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { entityQueries, useMe } from '../api/queries.ts';

/** A short, stable tag for what the manifest says, so a browser fetches it again when the room or its look changes. */
function tag(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

/**
 * Points the page at the room's home screen icon, name, and manifest, so adding the app to a phone saves the room's
 * look. Phones read these when someone adds the app, so they must follow the theme and the room signed in to.
 */
export function useHomeScreen(): void {
  const theme = useQuery(entityQueries.theme).data;
  const player = useMe().data?.id ?? '';
  useEffect(() => {
    if (!theme) return;
    // Signed out, the app is Party HQ itself; signed in, it is the room.
    const { icons } = player ? homeScreenLook(theme) : PARTY_HQ_HOME_SCREEN;
    const title = player ? theme.title : APP_NAME;
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', icons.touch);
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', title);
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', `/api/app/manifest.webmanifest?v=${tag([icons.any, title, player].join('\n'))}`);
  }, [theme, player]);
}
