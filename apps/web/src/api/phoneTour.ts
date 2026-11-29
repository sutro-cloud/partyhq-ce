import { routes, type Language, type Player } from '@playgiving/shared';
import { setLanguage } from '../i18n/store.ts';
import { call } from './client.ts';
import { meQuery, queryClient } from './queries.ts';

/** The search param the TV's tour gives the phone it shows: the player to show the app as. */
export const TOUR_PARAM = 'tour';

/** This copy of the app is the phone inside the TV's tour, so it speaks the TV's language. */
export const IN_TOUR_FRAME = window.parent !== window && new URLSearchParams(window.location.search).has(TOUR_PARAM);

/** What the TV's tour can ask of the phone app inside it. */
/** The phone speaks whatever the TV speaks, signed in or not: the TV tells it. */
export type PhoneTourControl = { setSignedIn: (signedIn: boolean) => void; setLanguage: (language: Language) => void };
type TourWindow = Window & { playgivingTour?: PhoneTourControl };

export const phoneTourControl = (frame: Window | null | undefined): PhoneTourControl | undefined => (frame as TourWindow | null | undefined)?.playgivingTour;

/**
 * The app inside the TV's tour of the app: the real pages, in a phone-sized frame on the TV, drawn
 * as one guest sees them. Only a host's session, in a frame, may do this, and it changes nothing
 * but what this copy of the page draws: the server still sees the host. Nobody can touch the frame
 * (it takes no pointer events), and the tour presses only controls that send nothing, so nothing is
 * ever sent as anyone.
 */
export async function startPhoneTour(): Promise<void> {
  const guestId = new URLSearchParams(window.location.search).get(TOUR_PARAM);
  if (!guestId || window.parent === window) return;
  const host = await call(routes.me)
    .then((r) => r.player)
    .catch(() => null);
  if (host?.role !== 'admin') return;
  const guest: Player = (await call(routes.listPlayers).catch(() => [])).find((p) => p.id === guestId) ?? host;

  // `me` never refetches (its staleTime is Infinity), so the guest stays signed in until the tour says otherwise.
  // The tour speaks the room's language, like the rest of the TV.
  const tourGuest: Player = { ...guest, language: null };
  queryClient.setQueryData(meQuery.queryKey, tourGuest);

  // The host's list has everyone's celebrations; the guest sees only their own.
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.query.queryKey[0] !== 'superCelebrations') return;
    const state = event.query.state.data as { items: { playerId: string }[] } | undefined;
    if (state && state.items.some((item) => item.playerId !== guest.id)) {
      queryClient.setQueryData(event.query.queryKey, { ...state, items: state.items.filter((item) => item.playerId === guest.id) });
    }
  });

  (window as TourWindow).playgivingTour = {
    setSignedIn: (signedIn) => queryClient.setQueryData(meQuery.queryKey, signedIn ? tourGuest : null),
    setLanguage: (language) => void setLanguage(language),
  };
}
