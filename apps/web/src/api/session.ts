import { routes, type Player } from '@playgiving/shared';
import { call } from './client.ts';
import { meQuery, queryClient, useMe, usePlayers } from './queries.ts';

const ROOM_KEY = 'playgiving.room';

/** The room this phone last logged into, so the next login only needs a username and PIN. */
export function lastRoom(): string {
  try {
    return localStorage.getItem(ROOM_KEY) ?? '';
  } catch {
    return '';
  }
}

export async function login(room: string, username: string, pin: string): Promise<Player> {
  const { player } = await call(routes.login, { body: { room, username, pin } });
  try {
    localStorage.setItem(ROOM_KEY, room.trim().toLowerCase());
  } catch {
    // Private browsing: the room is simply typed again next time.
  }
  queryClient.setQueryData(meQuery.queryKey, player);
  // The login screen showed the main party's theme; now the room's own.
  await queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
  return player;
}

/** Spends a pass from the admin service's "Open room" link and signs in as that room's host. */
export async function launch(token: string): Promise<Player> {
  const { player } = await call(routes.launch, { body: { token } });
  queryClient.setQueryData(meQuery.queryKey, player);
  await queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
  return player;
}

export async function logout(): Promise<void> {
  await call(routes.logout).catch(() => {});
  queryClient.setQueryData(meQuery.queryKey, null);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' && query.queryKey[0] !== 'health' });
}

/** The signed-in player, kept fresh from the players list (team moves and new avatars land there first). */
export function useSelf(): Player {
  const me = useMe().data;
  const players = usePlayers().data;
  if (!me) throw new Error('useSelf needs a signed-in session');
  return players?.find((p) => p.id === me.id) ?? me;
}
