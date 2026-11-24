import { adminRoutes, type AdminMe, type LaunchTarget, type RoomSummary } from '@playgiving/shared';
import { QueryCache, QueryClient, queryOptions, useQuery } from '@tanstack/react-query';
import { ApiError, call } from '@web/api/client.ts';

const ME_KEY = ['me'] as const;

/** A 401 means the session is gone, so the site drops back to the sign-in page. */
const onAuthLost = (error: unknown) => {
  if (error instanceof ApiError && error.status === 401) queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account: null });
};

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onAuthLost }),
  defaultOptions: { queries: { retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2 } },
});

export const meQuery = queryOptions({ queryKey: ME_KEY, queryFn: () => call(adminRoutes.me), staleTime: 60_000 });
export const roomsQuery = queryOptions({ queryKey: ['rooms'], queryFn: () => call(adminRoutes.listRooms) });
export const roomQuery = (id: string) => queryOptions({ queryKey: ['rooms', id], queryFn: () => call(adminRoutes.getRoom, { params: { id } }) });

export const useMe = () => useQuery(meQuery);

/** Puts a changed room in both the list and its own page. */
export function storeRoom(room: RoomSummary): void {
  queryClient.setQueryData(roomQuery(room.id).queryKey, room);
  void queryClient.invalidateQueries({ queryKey: roomsQuery.queryKey, exact: true });
}

/** Signs in with an email and password, or makes that account first. */
export async function passwordSignIn(mode: 'signIn' | 'signUp', body: { email: string; password: string }): Promise<void> {
  const { account } = await call(mode === 'signUp' ? adminRoutes.signUp : adminRoutes.signIn, { body });
  window.history.replaceState(null, '', window.location.pathname);
  queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account });
}

export async function setHostProfile(body: { name: string; username: string }): Promise<void> {
  const { account } = await call(adminRoutes.setHostProfile, { body });
  queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account });
}

export async function signOut(): Promise<void> {
  await call(adminRoutes.logout).catch(() => {});
  queryClient.setQueryData<AdminMe>(ME_KEY, (me) => me && { ...me, account: null });
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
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
