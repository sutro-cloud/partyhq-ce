import { routes, type Player } from '@playgiving/shared';
import { call } from './client.ts';
import { meQuery, queryClient, useMe, usePlayers } from './queries.ts';

export async function login(username: string, pin: string): Promise<Player> {
  const { player } = await call(routes.login, { body: { username, pin } });
  queryClient.setQueryData(meQuery.queryKey, player);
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
