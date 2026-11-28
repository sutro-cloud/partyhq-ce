import { DEFAULT_LANGUAGE } from '@playgiving/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useLive } from '../api/live.ts';
import { IN_TOUR_FRAME } from '../api/phoneTour.ts';
import { entityQueries, useMe } from '../api/queries.ts';
import { browserLanguage, pickedLanguage } from './device.ts';
import { setLanguage } from './store.ts';

/**
 * Keeps the app in the right language. The TV speaks the room's language, or the one the host picked for the screen it
 * is on (the lobby, a game's details, the tour), and tells the phone inside its tour to match. A phone speaks its player's own
 * choice, else the room's. Before signing in, the language picked on the login page, else the browser's.
 */
export function useLanguageSync(): void {
  const { pathname } = useLocation();
  const me = useMe();
  const settings = useQuery({ ...entityQueries.settings, enabled: Boolean(me.data) });
  const room = settings.data?.language;
  const player = me.data?.language ?? null;
  const signedIn = Boolean(me.data);
  const { state } = useLive();
  const screen = state && 'language' in state ? (state.language ?? null) : null;
  const tv = pathname === '/tv';
  const language = (signedIn ? (tv ? (screen ?? room) : (player ?? room)) : pickedLanguage()) ?? browserLanguage() ?? DEFAULT_LANGUAGE;

  useEffect(() => {
    // The phone inside the TV's tour takes its language from the TV, which tells it (PhoneTourControl).
    if (!IN_TOUR_FRAME) void setLanguage(language);
  }, [language]);
}
