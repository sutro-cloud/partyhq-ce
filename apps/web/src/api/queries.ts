import {
  computeStandings,
  isElimination,
  routes,
  type DataEntity,
  type Game,
  type GameId,
  type GameResult,
  type Player,
  type RouteDef,
  type RouteName,
  type RouteResponse,
  type Routes,
  type Settings,
  type Standing,
  type Team,
  type TeamId,
} from '@playgiving/shared';
import { MutationCache, QueryCache, QueryClient, queryOptions, useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ApiError, call, type CallOptions } from './client.ts';

const ME_KEY = ['me'] as const;

/** A 401 on any call means the session is gone (expired, or the server forgot it), so the app drops back to login. */
function onAuthLost(error: unknown): void {
  if (error instanceof ApiError && error.status === 401) queryClient.setQueryData(ME_KEY, null);
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onAuthLost }),
  mutationCache: new MutationCache({ onError: onAuthLost }),
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: true },
  },
});

export const entityQueries = {
  players: queryOptions({ queryKey: ['players'], queryFn: () => call(routes.listPlayers) }),
  teams: queryOptions({ queryKey: ['teams'], queryFn: () => call(routes.listTeams) }),
  games: queryOptions({ queryKey: ['games'], queryFn: () => call(routes.listGames) }),
  results: queryOptions({ queryKey: ['results'], queryFn: () => call(routes.listResults) }),
  settings: queryOptions({ queryKey: ['settings'], queryFn: () => call(routes.getSettings) }),
  avatarStyle: queryOptions({ queryKey: ['avatarStyle'], queryFn: () => call(routes.getAvatarStyle) }),
  theme: queryOptions({ queryKey: ['theme'], queryFn: () => call(routes.getTheme) }),
  superCelebrations: queryOptions({ queryKey: ['superCelebrations'], queryFn: () => call(routes.getSuperCelebrations) }),
  gallery: queryOptions({ queryKey: ['gallery'], queryFn: () => call(routes.listGalleryPhotos) }),
} satisfies Record<DataEntity, unknown>;

/** The room's login name never changes under a session, short of the host renaming it on the admin site. */
export const roomQuery = queryOptions({ queryKey: ['room'], queryFn: () => call(routes.getRoom), staleTime: Infinity });

export const meQuery = queryOptions({
  queryKey: ME_KEY,
  queryFn: async (): Promise<Player | null> => {
    try {
      return (await call(routes.me)).player;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: Infinity,
  retry: false,
});

const healthQuery = queryOptions({
  queryKey: ['health'],
  queryFn: () => call(routes.health),
  staleTime: 5 * 60_000,
});

export function invalidateEntity(entity: DataEntity): void {
  void queryClient.invalidateQueries({ queryKey: [entity] });
}

/**
 * Which cached collections each write touches. The server also announces every
 * change over the socket; this covers the gap when the socket is reconnecting.
 */
const TOUCHES: Partial<Record<RouteName, readonly DataEntity[]>> = {
  createPlayer: ['players'],
  updatePlayer: ['players'],
  deletePlayer: ['players'],
  uploadPlayerPhoto: ['players'],
  uploadPlayerAvatar: ['players'],
  generatePlayerAvatar: ['players'],
  generatePlayerReactions: ['players'],
  setTheme: ['theme'],
  generateTheme: ['theme'],
  setAvatarStyle: ['avatarStyle'],
  createTeam: ['teams'],
  updateTeam: ['teams'],
  deleteTeam: ['teams', 'players', 'results'],
  reorderTeams: ['teams'],
  assignTeams: ['players'],
  createGame: ['games'],
  createGameFromTemplate: ['games'],
  updateGame: ['games'],
  deleteGame: ['games', 'results'],
  reorderGames: ['games'],
  uploadGameVideo: ['games'],
  deleteGameVideo: ['games'],
  uploadGameMusic: ['games'],
  deleteGameMusic: ['games'],
  setGameMusicLink: ['games'],
  uploadDefaultMusic: ['settings'],
  setDefaultMusicLink: ['settings'],
  deleteDefaultMusic: ['settings'],
  uploadPodiumMusic: ['settings'],
  setPodiumMusicLink: ['settings'],
  deletePodiumMusic: ['settings'],
  uploadLobbyMusic: ['settings'],
  setLobbyMusicLink: ['settings'],
  deleteLobbyMusic: ['settings'],
  uploadTourMusic: ['settings'],
  setTourMusicLink: ['settings'],
  deleteTourMusic: ['settings'],
  submitResults: ['results', 'games'],
  clearResults: ['results', 'games'],
  clearAllResults: ['results', 'games'],
  updateSettings: ['settings', 'theme', 'superCelebrations'],
  createSuperCelebration: ['superCelebrations'],
  deleteSuperCelebration: ['superCelebrations'],
  showSuperCelebration: ['superCelebrations'],
  skipSuperCelebration: ['superCelebrations'],
  uploadGalleryPhoto: ['gallery'],
  deleteGalleryPhoto: ['gallery'],
};

type LooseCall = (route: RouteDef, options?: unknown) => Promise<unknown>;
type CallInput<R extends RouteDef> = Record<never, never> extends CallOptions<R> ? CallOptions<R> | void : CallOptions<R>;

export function useApi<N extends RouteName>(name: N) {
  return useMutation<RouteResponse<Routes[N]>, Error, CallInput<Routes[N]>>({
    mutationFn: (options) => (call as LooseCall)(routes[name], options ?? undefined) as Promise<RouteResponse<Routes[N]>>,
    onSuccess: () => TOUCHES[name]?.forEach(invalidateEntity),
  });
}

export const useMe = () => useQuery(meQuery);
export const useRoom = () => useQuery(roomQuery);
export const useHealth = () => useQuery(healthQuery);
export const usePlayers = () => useQuery(entityQueries.players);
export const useTeams = () => useQuery(entityQueries.teams);
export const useGames = () => useQuery(entityQueries.games);
export const useResults = () => useQuery(entityQueries.results);
export const useSettings = () => useQuery(entityQueries.settings);
export const useGallery = () => useQuery(entityQueries.gallery);
export const useAvatarStyle = () => useQuery(entityQueries.avatarStyle);
export const useSuperCelebrations = () => useQuery(entityQueries.superCelebrations);

export type Roster = { team: Team; players: Player[] };

/** Everything the show needs, with the lookups every screen would otherwise rebuild. */
export type Show = {
  players: Player[];
  teams: Team[];
  games: Game[];
  results: GameResult[];
  settings: Settings;
  rosters: Roster[];
  standings: Standing[];
  gameById: Map<GameId, Game>;
  teamById: Map<TeamId, Team>;
  /** Games the host marked done (saving results marks them too). */
  completedGameIds: Set<GameId>;
  /** Games with saved results, whose points count whether or not they are marked done. */
  scoredGameIds: Set<GameId>;
  /** The games each team won (ranked first, ties included), in game order. */
  winsByTeam: Map<TeamId, Game[]>;
};

function buildShow(players: Player[], teams: Team[], games: Game[], results: GameResult[], settings: Settings): Show {
  const sortedTeams = [...teams].sort((a, b) => a.sortOrder - b.sortOrder);
  const sortedGames = [...games].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    players,
    teams: sortedTeams,
    games: sortedGames,
    results,
    settings,
    rosters: sortedTeams.map((team) => ({ team, players: players.filter((p) => p.teamId === team.id) })),
    standings: computeStandings(sortedTeams, results, settings.pointsByRank),
    gameById: new Map(sortedGames.map((g) => [g.id, g])),
    teamById: new Map(sortedTeams.map((t) => [t.id, t])),
    completedGameIds: new Set(sortedGames.filter((g) => g.completed).map((g) => g.id)),
    scoredGameIds: new Set(results.map((r) => r.gameId)),
    winsByTeam: new Map(sortedTeams.map((team) => [team.id, sortedGames.filter((game) => results.some((r) => r.gameId === game.id && r.teamId === team.id && r.rank === 1))])),
  };
}

/** The teams and players taking part in one game: everyone on a team unless the host picked a lineup. */
export function lineup(show: Show, game: Game): Roster[] {
  // In an elimination game a team with nobody playing would never go out, and so would win.
  if (!game.participants) return isElimination(game.type) ? show.rosters.filter((r) => r.players.length > 0) : show.rosters;
  const chosen = new Set<string>(game.participants);
  return show.rosters.map(({ team, players }) => ({ team, players: players.filter((p) => chosen.has(p.id)) })).filter((r) => r.players.length > 0);
}

export function useShow(): Show | undefined {
  const [players, teams, games, results, settings] = useQueries({
    queries: [entityQueries.players, entityQueries.teams, entityQueries.games, entityQueries.results, entityQueries.settings],
  });
  const [p, t, g, r, s] = [players.data, teams.data, games.data, results.data, settings.data];
  return useMemo(() => (p && t && g && r && s ? buildShow(p, t, g, r, s) : undefined), [p, t, g, r, s]);
}
