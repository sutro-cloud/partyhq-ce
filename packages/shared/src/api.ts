import { z } from 'zod';
import { PlayerId, TeamId } from './ids.ts';
import { LiveCommand, LiveSnapshot } from './live.ts';
import { ReactionBody } from './reactions.ts';
import { parseVideoLink } from './media.ts';
import { DurationSec, Game, GameResult, HexColor, Player, Role, Settings, Team } from './models.ts';
import { CheckpointRanking, GameType, PlayMode, WordPool } from './gameTypes.ts';
import { SceneKey } from './scenes.ts';
import { CustomTheme, GenerateThemeBody, SetThemeBody, ThemeState } from './theme.ts';

export const Username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,24}$/, 'Usernames are 2–24 letters, numbers, dots, dashes or underscores');
/** A party's room, typed at login next to the username. Like a username, case does not matter. */
export const RoomName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,32}$/, 'Room names are 2–32 letters, numbers, dots, dashes or underscores');
export const Pin = z.string().regex(/^\d{4,6}$/, 'PIN must be 4–6 digits');
const Name = z.string().trim().min(1).max(40);
const VideoUrl = z
  .string()
  .trim()
  .refine((url) => parseVideoLink(url) !== null, 'Use a YouTube or Instagram video link');

export const LoginBody = z.object({ room: RoomName, username: Username, pin: Pin });
/** The single-use pass the admin service puts in an "Open room" link. */
export const LaunchBody = z.object({ token: z.string().min(20).max(200) });

export const CreatePlayerBody = z.object({
  name: Name,
  username: Username,
  pin: Pin,
  role: Role.default('player'),
  teamId: TeamId.nullable().default(null),
});
export const UpdatePlayerBody = z.object({
  name: Name.optional(),
  username: Username.optional(),
  pin: Pin.optional(),
  role: Role.optional(),
  teamId: TeamId.nullable().optional(),
});

export const CreateTeamBody = z.object({ name: Name, color: HexColor, emoji: z.string().max(16).default('🦃') });
export const UpdateTeamBody = z.object({
  name: Name.optional(),
  color: HexColor.optional(),
  emoji: z.string().max(16).optional(),
});
export const AssignTeamsBody = z.object({
  assignments: z.array(z.object({ playerId: PlayerId, teamId: TeamId.nullable() })),
});

/** A game's badge. New games get a trophy. */
export const DEFAULT_GAME_EMOJI = '🏆';
const GameEmoji = z.string().trim().min(1).max(16);

export const CreateGameBody = z.object({
  name: Name,
  emoji: GameEmoji.default(DEFAULT_GAME_EMOJI),
  tagline: z.string().max(120).default(''),
  instructions: z.string().max(4000).default(''),
  type: GameType.default('countdown'),
  /** Defaults by type: one at a time for Guess the word, all at once otherwise. */
  playMode: PlayMode.optional(),
  durationSec: DurationSec.default(60),
  ranking: CheckpointRanking.default('first-wins'),
  words: WordPool.default([]),
  scene: SceneKey.default('race'),
  videoUrl: VideoUrl.nullable().default(null),
});
/** Setting videoUrl replaces an uploaded video; null clears a linked (YouTube or Instagram) video. */
export const UpdateGameBody = z.object({
  name: Name.optional(),
  emoji: GameEmoji.optional(),
  noMusic: z.boolean().optional(),
  tagline: z.string().max(120).optional(),
  instructions: z.string().max(4000).optional(),
  type: GameType.optional(),
  playMode: PlayMode.optional(),
  durationSec: DurationSec.optional(),
  ranking: CheckpointRanking.optional(),
  words: WordPool.optional(),
  scene: SceneKey.optional(),
  videoUrl: VideoUrl.nullable().optional(),
  completed: z.boolean().optional(),
  participants: z.array(PlayerId).max(500).nullable().optional(),
});
export const ReorderBody = z.object({ ids: z.array(z.string().min(1)) });

export const SubmitResultsBody = z.object({
  ranks: z.array(z.object({ teamId: TeamId, rank: z.number().int().min(1) })).min(1),
});

/** The songs in Settings change through their own upload and link routes. */
export const UpdateSettingsBody = Settings.omit({ defaultMusic: true, podiumMusic: true }).partial();

/** A YouTube link (or id) to play as a song. */
export const SongLinkBody = z.object({ url: z.string().trim().min(1).max(500) });

/** The still image every AI avatar copies its look from. Null until the first avatar is made. */
export const AvatarStyle = z.object({ url: z.string().nullable() });
export const SetAvatarStyleBody = z.object({ playerId: PlayerId.nullable() });

/**
 * A head ready to draw on a body: an image strip with one `size`-pixel square per frame. `cutout`
 * says whether it is a cut-out bust (scarf at the bottom edge) or a plain picture for the round badge.
 */
export const HeadSheet = z.object({ url: z.string(), size: z.number().int(), frameMs: z.array(z.number()).min(1), cutout: z.boolean() });
export type HeadSheet = z.infer<typeof HeadSheet>;
export const HeadSheetsBody = z.object({ sources: z.array(z.string()).min(1).max(300) });

export const Ok = z.object({ ok: z.literal(true) });
export const ApiError = z.object({ error: z.string() });
export const MeResponse = z.object({ player: Player });
export const Health = z.object({ ok: z.literal(true), aiAvatars: z.enum(['openai', 'gemini']).nullable() });

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type RouteAuth = 'public' | 'user' | 'admin';

export type RouteDef = {
  method: Method;
  path: string;
  auth: RouteAuth;
  /** A zod schema for JSON bodies, or 'multipart' for a single file field named "file". */
  body?: z.ZodType | 'multipart';
  response: z.ZodType;
};

export const route = <const R extends RouteDef>(r: R): R => r;

/**
 * The HTTP contract. The server registers each route from this table and the
 * web client calls through it, so a path, auth level, or payload shape lives in
 * exactly one place. Errors are `ApiError` with a 4xx/5xx status.
 */
export const routes = {
  health: route({ method: 'GET', path: '/api/health', auth: 'public', response: Health }),

  login: route({ method: 'POST', path: '/api/auth/login', auth: 'public', body: LoginBody, response: MeResponse }),
  /** Signs in as a room's host with a pass from the admin service's "Open room" link. */
  launch: route({ method: 'POST', path: '/api/auth/launch', auth: 'public', body: LaunchBody, response: MeResponse }),
  logout: route({ method: 'POST', path: '/api/auth/logout', auth: 'user', response: Ok }),
  me: route({ method: 'GET', path: '/api/auth/me', auth: 'user', response: MeResponse }),

  listPlayers: route({ method: 'GET', path: '/api/players', auth: 'user', response: z.array(Player) }),
  createPlayer: route({ method: 'POST', path: '/api/players', auth: 'admin', body: CreatePlayerBody, response: Player }),
  updatePlayer: route({ method: 'PATCH', path: '/api/players/:id', auth: 'admin', body: UpdatePlayerBody, response: Player }),
  deletePlayer: route({ method: 'DELETE', path: '/api/players/:id', auth: 'admin', response: Ok }),
  /** A player can change their own photo and avatar; the host can change anyone's. */
  uploadPlayerPhoto: route({ method: 'POST', path: '/api/players/:id/photo', auth: 'user', body: 'multipart', response: Player }),
  uploadPlayerAvatar: route({ method: 'POST', path: '/api/players/:id/avatar', auth: 'user', body: 'multipart', response: Player }),
  generatePlayerAvatar: route({ method: 'POST', path: '/api/players/:id/avatar/generate', auth: 'user', response: Player }),
  /** Draws the reaction faces the player is missing; a new avatar redraws them all on its own. */
  generatePlayerReactions: route({ method: 'POST', path: '/api/players/:id/reactions/generate', auth: 'user', response: Player }),
  /** Head sheets for avatar or photo URLs, in the same order; null for a URL that cannot be a head. */
  headSheets: route({ method: 'POST', path: '/api/heads', auth: 'user', body: HeadSheetsBody, response: z.array(HeadSheet.nullable()) }),
  /** Public, so the login screen and a TV that has not signed in yet are already dressed for the party. */
  getTheme: route({ method: 'GET', path: '/api/theme', auth: 'public', response: ThemeState }),
  setTheme: route({ method: 'PUT', path: '/api/theme', auth: 'admin', body: SetThemeBody, response: ThemeState }),
  /** Starts drawing a custom theme's logo and colours from a description; returns at once with status `generating`. */
  generateTheme: route({ method: 'POST', path: '/api/theme/custom', auth: 'admin', body: GenerateThemeBody, response: CustomTheme }),
  getAvatarStyle: route({ method: 'GET', path: '/api/avatar-style', auth: 'user', response: AvatarStyle }),
  setAvatarStyle: route({ method: 'PUT', path: '/api/avatar-style', auth: 'admin', body: SetAvatarStyleBody, response: AvatarStyle }),

  listTeams: route({ method: 'GET', path: '/api/teams', auth: 'user', response: z.array(Team) }),
  createTeam: route({ method: 'POST', path: '/api/teams', auth: 'admin', body: CreateTeamBody, response: Team }),
  updateTeam: route({ method: 'PATCH', path: '/api/teams/:id', auth: 'admin', body: UpdateTeamBody, response: Team }),
  deleteTeam: route({ method: 'DELETE', path: '/api/teams/:id', auth: 'admin', response: Ok }),
  reorderTeams: route({ method: 'PUT', path: '/api/teams/order', auth: 'admin', body: ReorderBody, response: z.array(Team) }),
  assignTeams: route({ method: 'PUT', path: '/api/teams/assignments', auth: 'admin', body: AssignTeamsBody, response: z.array(Player) }),

  listGames: route({ method: 'GET', path: '/api/games', auth: 'user', response: z.array(Game) }),
  getGame: route({ method: 'GET', path: '/api/games/:id', auth: 'user', response: Game }),
  createGame: route({ method: 'POST', path: '/api/games', auth: 'admin', body: CreateGameBody, response: Game }),
  updateGame: route({ method: 'PATCH', path: '/api/games/:id', auth: 'admin', body: UpdateGameBody, response: Game }),
  deleteGame: route({ method: 'DELETE', path: '/api/games/:id', auth: 'admin', response: Ok }),
  reorderGames: route({ method: 'PUT', path: '/api/games/order', auth: 'admin', body: ReorderBody, response: z.array(Game) }),
  uploadGameVideo: route({ method: 'POST', path: '/api/games/:id/video', auth: 'admin', body: 'multipart', response: Game }),
  deleteGameVideo: route({ method: 'DELETE', path: '/api/games/:id/video', auth: 'admin', response: Game }),
  uploadGameMusic: route({ method: 'POST', path: '/api/games/:id/music', auth: 'admin', body: 'multipart', response: Game }),
  deleteGameMusic: route({ method: 'DELETE', path: '/api/games/:id/music', auth: 'admin', response: Game }),
  setGameMusicLink: route({ method: 'PUT', path: '/api/games/:id/music-link', auth: 'admin', body: SongLinkBody, response: Game }),

  listResults: route({ method: 'GET', path: '/api/results', auth: 'user', response: z.array(GameResult) }),
  submitResults: route({ method: 'PUT', path: '/api/games/:id/results', auth: 'admin', body: SubmitResultsBody, response: z.array(GameResult) }),
  /** Clears one game's results and marks it not completed again. */
  clearResults: route({ method: 'DELETE', path: '/api/games/:id/results', auth: 'admin', response: Ok }),
  /** Clears every result and marks every game not completed: a fresh start for the scoreboard. */
  clearAllResults: route({ method: 'DELETE', path: '/api/results', auth: 'admin', response: Ok }),

  getSettings: route({ method: 'GET', path: '/api/settings', auth: 'user', response: Settings }),
  updateSettings: route({ method: 'PATCH', path: '/api/settings', auth: 'admin', body: UpdateSettingsBody, response: Settings }),
  uploadDefaultMusic: route({ method: 'POST', path: '/api/settings/music', auth: 'admin', body: 'multipart', response: Settings }),
  setDefaultMusicLink: route({ method: 'PUT', path: '/api/settings/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deleteDefaultMusic: route({ method: 'DELETE', path: '/api/settings/music', auth: 'admin', response: Settings }),
  uploadPodiumMusic: route({ method: 'POST', path: '/api/settings/podium/music', auth: 'admin', body: 'multipart', response: Settings }),
  setPodiumMusicLink: route({ method: 'PUT', path: '/api/settings/podium/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deletePodiumMusic: route({ method: 'DELETE', path: '/api/settings/podium/music', auth: 'admin', response: Settings }),

  getLive: route({ method: 'GET', path: '/api/live', auth: 'user', response: LiveSnapshot }),
  liveCommand: route({ method: 'POST', path: '/api/live/command', auth: 'admin', body: LiveCommand, response: LiveSnapshot }),

  react: route({ method: 'POST', path: '/api/reactions', auth: 'user', body: ReactionBody, response: Ok }),
} as const;

export type Routes = typeof routes;
export type RouteName = keyof Routes;

export type PathParams<P extends string> = P extends `${string}:${infer Param}/${infer Rest}`
  ? { [K in Param]: string } & PathParams<`/${Rest}`>
  : P extends `${string}:${infer Param}`
    ? { [K in Param]: string }
    : Record<never, never>;

export type RouteBody<R extends RouteDef> = R['body'] extends z.ZodType ? z.input<R['body']> : R['body'] extends 'multipart' ? File | Blob : undefined;
export type RouteResponse<R extends RouteDef> = z.infer<R['response']>;

export function buildPath<P extends string>(path: P, params: PathParams<P>): string {
  return path.replace(/:([A-Za-z]+)/g, (_match, key: string) => {
    const value = (params as Record<string, string>)[key];
    if (value === undefined) throw new Error(`Missing path param "${key}" for ${path}`);
    return encodeURIComponent(value);
  });
}
