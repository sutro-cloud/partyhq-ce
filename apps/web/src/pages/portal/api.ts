import { adminRoutes, type AdminMe, type AiSettingsBody, type LaunchTarget, type RoomSummary } from '@playgiving/shared';
import { QueryCache, QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import { ApiError, call } from '../../api/client.ts';

const ME_KEY = ['portal', 'me'] as const;

/** Where guests open the game: this same server, at the address this page was opened at. */
export const PLAY_URL = window.location.origin;

/** A 401 means the session is gone, so the portal drops back to the sign-in page. */
const onAuthLost = (error: unknown) => {
  if (error instanceof ApiError && error.status === 401) queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account: null });
};

/**
 * The portal's own cache. The game's signs a player out on any 401, and the portal's 401s are about the admin
 * account, never the player this browser may also be signed in as.
 */
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onAuthLost }),
  defaultOptions: { queries: { retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2 } },
});

export const meQuery = queryOptions({ queryKey: ME_KEY, queryFn: () => call(adminRoutes.me), staleTime: 60_000 });
export const roomsQuery = queryOptions({ queryKey: ['portal', 'rooms'], queryFn: () => call(adminRoutes.listRooms) });
export const roomQuery = (id: string) => queryOptions({ queryKey: ['portal', 'rooms', id], queryFn: () => call(adminRoutes.getRoom, { params: { id } }) });
export const serverQuery = queryOptions({ queryKey: ['portal', 'server'], queryFn: () => call(adminRoutes.serverSettings) });
export const aiQuery = queryOptions({ queryKey: ['portal', 'ai'], queryFn: () => call(adminRoutes.getAiSettings) });

export const useMe = () => useQuery(meQuery);

/** Puts a changed room in both the list and its own page. */
export function storeRoom(room: RoomSummary): void {
  queryClient.setQueryData(roomQuery(room.id).queryKey, room);
  void queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey, exact: true });
}

const signedIn = ({ account }: { account: AdminMe['account'] }) =>
  queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account, needsSetup: false });

export async function signIn(body: { username: string; password: string }): Promise<void> {
  signedIn(await call(adminRoutes.signIn, { body }));
}

export async function signUp(body: { name: string; username: string; password: string }): Promise<void> {
  signedIn(await call(adminRoutes.signUp, { body }));
}

/** Makes the first account, with the keys it brings, and signs it in. */
export async function finishSetup(body: { name: string; username: string; password: string; openai: string | null; gemini: string | null }): Promise<void> {
  signedIn(await call(adminRoutes.setup, { body }));
}

export async function saveAi(body: AiSettingsBody): Promise<void> {
  queryClient.setQueryData(aiQuery.queryKey, await call(adminRoutes.setAiSettings, { body }));
}

export async function signOut(): Promise<void> {
  await call(adminRoutes.logout).catch(() => {});
  queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account: null });
  queryClient.removeQueries({ predicate: (query) => query.queryKey[1] !== 'me' });
}

/**
 * Opens the room in a new tab, signed in as its host. The tab opens before the request, inside the
 * click, because browsers block tabs opened after an `await`.
 */
export async function openRoom(id: string, to: LaunchTarget): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const { url } = await call(adminRoutes.launchRoom, { params: { id }, body: { to } });
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}
