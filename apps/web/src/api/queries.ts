import {
  GAME_TRANSLATED_FIELDS,
  SETTINGS_TRANSLATED_FIELDS,
  computeStandings,
  localized,
  isElimination,
  routes,
  type DataEntity,
  type Language,
  type LiveState,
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
  type Tiebreak,
  type TiebreakId,
} from '@playgiving/shared';
import { MutationCache, QueryCache, QueryClient, queryOptions, useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useI18n } from '../i18n/store.ts';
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
  tiebreaks: queryOptions({ queryKey: ['tiebreaks'], queryFn: () => call(routes.listTiebreaks) }),
  settings: queryOptions({ queryKey: ['settings'], queryFn: () => call(routes.getSettings) }),
  translations: queryOptions({ queryKey: ['translations'], queryFn: () => call(routes.getTranslationStatus) }),
  avatarStyle: queryOptions({ queryKey: ['avatarStyle'], queryFn: () => call(routes.getAvatarStyle) }),
  theme: queryOptions({ queryKey: ['theme'], queryFn: () => call(routes.getTheme) }),
  superCelebrations: queryOptions({ queryKey: ['superCelebrations'], queryFn: () => call(routes.getSuperCelebrations) }),
  gallery: queryOptions({ queryKey: ['gallery'], queryFn: () => call(routes.listGalleryPhotos) }),
} satisfies Record<DataEntity, unknown>;

/** The room's login name never changes under a session, short of the host renaming it in the admin portal. */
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

/** What the server says about the caller's room, its AI above all, so a new login asks again. */
const healthQuery = (playerId: string | null) =>
  queryOptions({
    queryKey: ['health', playerId],
    queryFn: () => call(routes.health),
    staleTime: 5 * 60_000,
  });

export function invalidateEntity(entity: DataEntity): void {
  void queryClient.invalidateQueries({ queryKey: [entity] });
  // The room's AI keys changing in the admin portal announces settings: which AI features are on may have changed.
  if (entity === 'settings') void queryClient.invalidateQueries({ queryKey: ['health'] });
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
  clearCustomTheme: ['theme'],
  setCustomThemeColors: ['theme'],
  resetCustomThemeColors: ['theme'],
  setAvatarStyle: ['avatarStyle'],
  createTeam: ['teams'],
  updateTeam: ['teams'],
  deleteTeam: ['teams', 'players', 'results'],
  reorderTeams: ['teams'],
  assignTeams: ['players'],
  createGame: ['games'],
  createGameFromTemplate: ['games'],
  updateGame: ['games', 'translations'],
  setGameTranslation: ['games', 'translations'],
  regenerateGameTranslations: ['games', 'translations'],
  runTranslations: ['translations'],
  deleteGame: ['games', 'results'],
  reorderGames: ['games'],
  dealLineups: ['games'],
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
  updateSettings: ['settings', 'theme', 'superCelebrations', 'translations'],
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
export const useHealth = () => useQuery(healthQuery(useMe().data?.id ?? null));
export const usePlayers = () => useQuery(entityQueries.players);
export const useTeams = () => useQuery(entityQueries.teams);
export const useGames = () => useQuery(entityQueries.games);
export const useSettings = () => useQuery(entityQueries.settings);
export const useGallery = () => useQuery(entityQueries.gallery);
export const useAvatarStyle = () => useQuery(entityQueries.avatarStyle);
export const useSuperCelebrations = () => useQuery(entityQueries.superCelebrations);

export type Roster = { team: Team; players: Player[] };

/**
 * Everything the show needs, with the lookups every screen would otherwise rebuild. Game names,
 * instructions, and the party's title, prize, and join message are in the reader's language when the host's text has
 * been translated into it; screens that edit them read the raw queries instead.
 */
export type Show = {
  players: Player[];
  teams: Team[];
  games: Game[];
  results: GameResult[];
  /** Games played again to settle ties on points, oldest first. */
  tiebreaks: Tiebreak[];
  tiebreakById: Map<TiebreakId, Tiebreak>;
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

function buildShow(
  players: Player[],
  teams: Team[],
  games: Game[],
  results: GameResult[],
  tiebreaks: Tiebreak[],
  roomSettings: Settings,
  language: Language,
): Show {
  const sortedTeams = [...teams].sort((a, b) => a.sortOrder - b.sortOrder);
  const sortedGames = [...games]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((game) => localized(game, GAME_TRANSLATED_FIELDS, language, roomSettings.language));
  const settings = localized(roomSettings, SETTINGS_TRANSLATED_FIELDS, language, roomSettings.language);
  return {
    players,
    teams: sortedTeams,
    games: sortedGames,
    results,
    tiebreaks,
    tiebreakById: new Map(tiebreaks.map((t) => [t.id, t])),
    settings,
    rosters: sortedTeams.map((team) => ({ team, players: players.filter((p) => p.teamId === team.id) })),
    standings: computeStandings(sortedTeams, results, settings.pointsByRank, tiebreaks),
    gameById: new Map(sortedGames.map((g) => [g.id, g])),
    teamById: new Map(sortedTeams.map((t) => [t.id, t])),
    completedGameIds: new Set(sortedGames.filter((g) => g.completed).map((g) => g.id)),
    scoredGameIds: new Set(results.map((r) => r.gameId)),
    winsByTeam: new Map(
      sortedTeams.map((team) => [team.id, sortedGames.filter((game) => results.some((r) => r.gameId === game.id && r.teamId === team.id && r.rank === 1))]),
    ),
  };
}

type GameState = Extract<LiveState, { gameId: unknown }>;

/**
 * The game on the TV as it is being played. A tiebreaker plays it with the players the host picked from the tied
 * teams, so its lineup stands in for the game's own. Undefined once the game is deleted.
 */
export function liveGame(show: Show, state: GameState): Game | undefined {
  const game = show.gameById.get(state.gameId);
  const tiebreak = state.tiebreak === null ? undefined : show.tiebreakById.get(state.tiebreak);
  if (!game || !tiebreak) return game;
  const tied = new Set<string>(tiebreak.teamIds);
  const picked = new Set<string>(tiebreak.participants);
  return { ...game, participants: show.players.filter((p) => picked.has(p.id) && p.teamId !== null && tied.has(p.teamId)).map((p) => p.id) };
}

/** The teams and players taking part in one game: everyone on a team unless the host picked a lineup. */
export function lineup(show: Show, game: Game): Roster[] {
  // In an elimination game a team with nobody playing would never go out, and so would win.
  if (!game.participants) return isElimination(game.type) ? show.rosters.filter((r) => r.players.length > 0) : show.rosters;
  const chosen = new Set<string>(game.participants);
  return show.rosters.map(({ team, players }) => ({ team, players: players.filter((p) => chosen.has(p.id)) })).filter((r) => r.players.length > 0);
}

export function useShow(): Show | undefined {
  const [players, teams, games, results, tiebreaks, settings] = useQueries({
    queries: [entityQueries.players, entityQueries.teams, entityQueries.games, entityQueries.results, entityQueries.tiebreaks, entityQueries.settings],
  });
  const { language } = useI18n();
  const [p, t, g, r, tb, s] = [players.data, teams.data, games.data, results.data, tiebreaks.data, settings.data];
  return useMemo(() => (p && t && g && r && tb && s ? buildShow(p, t, g, r, tb, s, language) : undefined), [p, t, g, r, tb, s, language]);
}
