import { z } from 'zod';
import { AiFeatures } from './ai.ts';
import { GameId, PlayerId, TeamId } from './ids.ts';
import { GameTranslations, TranslationStatus } from './i18n/content.ts';
import { Language } from './i18n/languages.ts';
import { MAX_PLAYERS, PlayersPerTeam } from './lineups.ts';
import { MATERIALS_MAX, MaterialEdit, MaterialSpec } from './materials.ts';
import { LiveCommand, LiveSnapshot } from './live.ts';
import { ReactionBody } from './reactions.ts';
import { CreateSuperCelebrationBody, PauseSuperCelebrationsBody, SuperCelebration, SuperCelebrationState } from './superCelebrations.ts';
import { GalleryPhoto } from './gallery.ts';
import { parseVideoLink } from './media.ts';
import { DurationSec, Game, GameResult, HexColor, Player, Role, Settings, Team, Tiebreak } from './models.ts';
import { CheckpointRanking, GameType, PlayMode, WordPool } from './gameTypes.ts';
import { SceneKey } from './scenes.ts';
import { CustomTheme, GenerateThemeBody, SetThemeBody, ThemeColorOverrides, ThemeState, WebManifest } from './theme.ts';

export const Username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,24}$/, 'usernameFormat');
/** A party's room, typed at login next to the username. Like a username, case does not matter. */
/** The search param on the login link that types the room's name in for the guest. */
export const ROOM_PARAM = 'room';

export const RoomName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,32}$/, 'roomNameFormat');
export const Pin = z.string().regex(/^\d{4,6}$/, 'pinFormat');
const Name = z.string().trim().min(1).max(40);
const VideoUrl = z
  .string()
  .trim()
  .refine((url) => parseVideoLink(url) !== null, 'videoLinkRequired');

export const LoginBody = z.object({ room: RoomName, username: Username, pin: Pin });
export const LoginChoicesQuery = z.object({ room: RoomName });
/**
 * Who can log in to a room, when its host lets guests pick their name. Null for every other room, an unknown one
 * included, so the answer never tells whether a room exists.
 */
/** `language` is the room's, so the login page can speak it before anyone signs in; like the names, only for a room that lists them. */
export const LoginChoices = z.object({ players: z.array(z.object({ username: z.string(), name: z.string() })).nullable(), language: Language.nullable() });
export type LoginChoices = z.infer<typeof LoginChoices>;
/** A player changing their own PIN proves they know the current one; the host resets anyone's from Players. */
export const ChangePinBody = z.object({ currentPin: Pin, newPin: Pin });
/** The player's own language; null follows the room's. */
export const SetMyLanguageBody = z.object({ language: Language.nullable() });
/** The single-use pass the admin portal puts in an "Open room" link. */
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
  instructions: z.string().max(4000).default(''),
  type: GameType.default('countdown'),
  /** Defaults by type: one at a time for Guess the word, all at once otherwise. */
  playMode: PlayMode.optional(),
  durationSec: DurationSec.default(60),
  ranking: CheckpointRanking.default('first-wins'),
  words: WordPool.default([]),
  decoys: WordPool.default([]),
  scene: SceneKey.default('race'),
  videoUrl: VideoUrl.nullable().default(null),
  playersPerTeam: PlayersPerTeam.nullable().default(null),
  materials: z.array(MaterialSpec).max(MATERIALS_MAX).default([]),
});
/** Optional words for the AI about this one drawing, such as "Her eyes are green". */
export const GenerateAvatarBody = z.object({ instructions: z.string().trim().max(300).optional() }).optional();

/** A library template's id, which is its file's name: `stache-and-dash` for `stache-and-dash.json`. */
export const GameTemplateId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'templateIdFormat')
  .max(60);
const TemplateTag = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'templateTagFormat')
  .max(24);
/**
 * A ready-made game in the library: how to set one up, with nothing from a room in it (no players,
 * results, or uploads; videos are links). A template file holds everything but the id.
 */
/** `translations` are the library's own, into every other language, each fingerprinted against the English text (`just translate-library` keeps them up to date). */
/** A library game says how many players each team sends, so a room can pick its lineups at random. */
export const GameTemplateFile = CreateGameBody.extend({
  playMode: PlayMode,
  playersPerTeam: PlayersPerTeam,
  tags: z.array(TemplateTag).max(8),
  translations: GameTranslations.default({}),
}).strict();
export const GameTemplate = GameTemplateFile.extend({ id: GameTemplateId });
export type GameTemplate = z.infer<typeof GameTemplate>;
/** Every filter is optional; `q` matches words anywhere in a template, ignoring case and accents. */
export const GameTemplateQuery = z.object({
  q: z.string().trim().max(80).optional(),
  type: GameType.optional(),
  playMode: PlayMode.optional(),
  tag: TemplateTag.optional(),
});
export type GameTemplateQuery = z.infer<typeof GameTemplateQuery>;
/** The matching templates, and every tag in the library for the filter chips. */
export const GameTemplateList = z.object({ templates: z.array(GameTemplate), tags: z.array(z.string()) });
export const FromTemplateBody = z.object({ templateId: GameTemplateId });

/** Setting videoUrl replaces an uploaded video; null clears a linked (YouTube or Instagram) video. */
export const UpdateGameBody = z.object({
  name: Name.optional(),
  emoji: GameEmoji.optional(),
  noMusic: z.boolean().optional(),
  instructions: z.string().max(4000).optional(),
  type: GameType.optional(),
  playMode: PlayMode.optional(),
  durationSec: DurationSec.optional(),
  ranking: CheckpointRanking.optional(),
  words: WordPool.optional(),
  decoys: WordPool.optional(),
  scene: SceneKey.optional(),
  videoUrl: VideoUrl.nullable().optional(),
  completed: z.boolean().optional(),
  participants: z.array(PlayerId).max(MAX_PLAYERS).nullable().optional(),
  playersPerTeam: PlayersPerTeam.nullable().optional(),
  /** The whole checklist, replacing the old one. */
  materials: z.array(MaterialEdit).max(MATERIALS_MAX).optional(),
});
export const ReorderBody = z.object({ ids: z.array(z.string().min(1)) });

export const SubmitResultsBody = z.object({
  ranks: z.array(z.object({ teamId: TeamId, rank: z.number().int().min(1) })).min(1),
});

/** The host's own translation of a game into one language, written or fixed by hand. */
export const SetGameTranslationBody = z.object({
  language: Language,
  name: z.string().trim().min(1, 'translationNameRequired').max(80),
  instructions: z.string().trim().max(5000),
});

/** Plays a room game to settle teams level on points, with the players the host picked from those teams. */
export const StartTiebreakBody = z.object({
  gameId: GameId,
  teamIds: z.array(TeamId).min(2).max(100),
  participants: z.array(PlayerId).min(1).max(MAX_PLAYERS),
});

/** The songs in Settings change through their own upload and link routes. */
export const UpdateSettingsBody = Settings.omit({ defaultMusic: true, podiumMusic: true, lobbyMusic: true, tourMusic: true, translations: true }).partial();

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
/** The room this session belongs to, by the name people type at login. */
export const RoomInfo = z.object({ name: z.string() });
/** `ai` is what the caller's room can do with its owner's keys (nothing before login); `needsSetup` sends a fresh install to the setup wizard. */
export const Health = z.object({ ok: z.literal(true), ai: AiFeatures, needsSetup: z.boolean() });

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type RouteAuth = 'public' | 'user' | 'admin';

export type RouteDef = {
  method: Method;
  path: string;
  auth: RouteAuth;
  /** A zod schema for JSON bodies, or 'multipart' for a single file field named "file". */
  body?: z.ZodType | 'multipart';
  /** A zod schema for the query string. Every field arrives as a string, or not at all. */
  query?: z.ZodType;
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

  loginChoices: route({ method: 'GET', path: '/api/auth/login-choices', auth: 'public', query: LoginChoicesQuery, response: LoginChoices }),
  login: route({ method: 'POST', path: '/api/auth/login', auth: 'public', body: LoginBody, response: MeResponse }),
  /** Signs in as a room's host with a pass from the admin portal's "Open room" link. */
  launch: route({ method: 'POST', path: '/api/auth/launch', auth: 'public', body: LaunchBody, response: MeResponse }),
  logout: route({ method: 'POST', path: '/api/auth/logout', auth: 'user', response: Ok }),
  changePin: route({ method: 'POST', path: '/api/auth/pin', auth: 'user', body: ChangePinBody, response: Ok }),
  me: route({ method: 'GET', path: '/api/auth/me', auth: 'user', response: MeResponse }),
  setMyLanguage: route({ method: 'PUT', path: '/api/auth/me/language', auth: 'user', body: SetMyLanguageBody, response: MeResponse }),
  getRoom: route({ method: 'GET', path: '/api/room', auth: 'user', response: RoomInfo }),

  listPlayers: route({ method: 'GET', path: '/api/players', auth: 'user', response: z.array(Player) }),
  createPlayer: route({ method: 'POST', path: '/api/players', auth: 'admin', body: CreatePlayerBody, response: Player }),
  updatePlayer: route({ method: 'PATCH', path: '/api/players/:id', auth: 'admin', body: UpdatePlayerBody, response: Player }),
  deletePlayer: route({ method: 'DELETE', path: '/api/players/:id', auth: 'admin', response: Ok }),
  /** A player can change their own photo and avatar; the host can change anyone's. */
  uploadPlayerPhoto: route({ method: 'POST', path: '/api/players/:id/photo', auth: 'user', body: 'multipart', response: Player }),
  uploadPlayerAvatar: route({ method: 'POST', path: '/api/players/:id/avatar', auth: 'user', body: 'multipart', response: Player }),
  generatePlayerAvatar: route({ method: 'POST', path: '/api/players/:id/avatar/generate', auth: 'user', body: GenerateAvatarBody, response: Player }),
  /** Draws the reaction faces the player is missing; a new avatar redraws them all on its own. */
  generatePlayerReactions: route({ method: 'POST', path: '/api/players/:id/reactions/generate', auth: 'user', response: Player }),
  /** Head sheets for avatar or photo URLs, in the same order; null for a URL that cannot be a head. */
  headSheets: route({ method: 'POST', path: '/api/heads', auth: 'user', body: HeadSheetsBody, response: z.array(HeadSheet.nullable()) }),
  /** Public, so the login screen and a TV that has not signed in yet are already dressed for the party. */
  getTheme: route({ method: 'GET', path: '/api/theme', auth: 'public', response: ThemeState }),
  /**
   * The web manifest for adding the app to a home screen: the signed-in room's name, and icons from its theme. Each
   * room has its own `id`, so a phone can keep two rooms side by side.
   */
  getAppManifest: route({ method: 'GET', path: '/api/app/manifest.webmanifest', auth: 'public', response: WebManifest }),
  setTheme: route({ method: 'PUT', path: '/api/theme', auth: 'admin', body: SetThemeBody, response: ThemeState }),
  /** Starts drawing a custom theme's logo and colours from a description; returns at once with status `generating`. */
  generateTheme: route({ method: 'POST', path: '/api/theme/custom', auth: 'admin', body: GenerateThemeBody, response: CustomTheme }),
  /** Deletes the custom theme: its picture, colours, the host's colours, and description. Screens wearing it go back to Party. */
  clearCustomTheme: route({ method: 'DELETE', path: '/api/theme/custom', auth: 'admin', response: ThemeState }),
  /** Replaces the host's own colours over the custom theme's with these, the ones they changed. A new custom theme starts without them. */
  setCustomThemeColors: route({ method: 'PUT', path: '/api/theme/custom/colors', auth: 'admin', body: ThemeColorOverrides, response: ThemeState }),
  /** Drops the host's own colours, so the custom theme wears the ones read off its logo again. */
  resetCustomThemeColors: route({ method: 'DELETE', path: '/api/theme/custom/colors', auth: 'admin', response: ThemeState }),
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
  /** Searches the game library, which is the same for every room. */
  listGameTemplates: route({ method: 'GET', path: '/api/game-templates', auth: 'admin', query: GameTemplateQuery, response: GameTemplateList }),
  /** Adds a library game to this room, as if the host had typed it in. */
  createGameFromTemplate: route({ method: 'POST', path: '/api/games/from-template', auth: 'admin', body: FromTemplateBody, response: Game }),
  updateGame: route({ method: 'PATCH', path: '/api/games/:id', auth: 'admin', body: UpdateGameBody, response: Game }),
  deleteGame: route({ method: 'DELETE', path: '/api/games/:id', auth: 'admin', response: Ok }),
  /** Saves the host's own translation into one language; the AI never replaces it. */
  setGameTranslation: route({ method: 'PUT', path: '/api/games/:id/translation', auth: 'admin', body: SetGameTranslationBody, response: Game }),
  /** Drops every translation of the game, the host's own included, so the AI translates it afresh. */
  regenerateGameTranslations: route({ method: 'POST', path: '/api/games/:id/translations/regenerate', auth: 'admin', response: Game }),
  /**
   * Picks new lineups at random for every game that says how many players each team sends, leaving out completed games
   * and the one on the TV. Players who have played least go first.
   */
  dealLineups: route({ method: 'POST', path: '/api/games/lineups/deal', auth: 'admin', response: z.array(Game) }),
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

  /** Every tiebreaker played or set up in the room, oldest first. */
  listTiebreaks: route({ method: 'GET', path: '/api/tiebreaks', auth: 'user', response: z.array(Tiebreak) }),
  /** Sets up a tiebreaker and puts its game's overview on the TV. */
  startTiebreak: route({ method: 'POST', path: '/api/tiebreaks', auth: 'admin', body: StartTiebreakBody, response: LiveSnapshot }),
  /** Saves a tiebreaker's places. They order the tied teams and score no points. */
  submitTiebreakResults: route({ method: 'PUT', path: '/api/tiebreaks/:id/results', auth: 'admin', body: SubmitResultsBody, response: Tiebreak }),

  /** Where the AI translations of the host's text stand. */
  getTranslationStatus: route({ method: 'GET', path: '/api/translations', auth: 'admin', response: TranslationStatus }),
  /** Translates whatever is missing or out of date now, instead of waiting for the next edit. */
  runTranslations: route({ method: 'POST', path: '/api/translations/run', auth: 'admin', response: TranslationStatus }),

  getSettings: route({ method: 'GET', path: '/api/settings', auth: 'user', response: Settings }),
  updateSettings: route({ method: 'PATCH', path: '/api/settings', auth: 'admin', body: UpdateSettingsBody, response: Settings }),
  uploadDefaultMusic: route({ method: 'POST', path: '/api/settings/music', auth: 'admin', body: 'multipart', response: Settings }),
  setDefaultMusicLink: route({ method: 'PUT', path: '/api/settings/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deleteDefaultMusic: route({ method: 'DELETE', path: '/api/settings/music', auth: 'admin', response: Settings }),
  uploadPodiumMusic: route({ method: 'POST', path: '/api/settings/podium/music', auth: 'admin', body: 'multipart', response: Settings }),
  setPodiumMusicLink: route({ method: 'PUT', path: '/api/settings/podium/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deletePodiumMusic: route({ method: 'DELETE', path: '/api/settings/podium/music', auth: 'admin', response: Settings }),
  uploadLobbyMusic: route({ method: 'POST', path: '/api/settings/lobby/music', auth: 'admin', body: 'multipart', response: Settings }),
  setLobbyMusicLink: route({ method: 'PUT', path: '/api/settings/lobby/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deleteLobbyMusic: route({ method: 'DELETE', path: '/api/settings/lobby/music', auth: 'admin', response: Settings }),
  uploadTourMusic: route({ method: 'POST', path: '/api/settings/tour/music', auth: 'admin', body: 'multipart', response: Settings }),
  setTourMusicLink: route({ method: 'PUT', path: '/api/settings/tour/music-link', auth: 'admin', body: SongLinkBody, response: Settings }),
  deleteTourMusic: route({ method: 'DELETE', path: '/api/settings/tour/music', auth: 'admin', response: Settings }),

  /** The room's party photos, oldest first. */
  listGalleryPhotos: route({ method: 'GET', path: '/api/gallery', auth: 'user', response: z.array(GalleryPhoto) }),
  /** Adds one photo. The server stores a compressed copy and throws the original away. */
  uploadGalleryPhoto: route({ method: 'POST', path: '/api/gallery', auth: 'admin', body: 'multipart', response: GalleryPhoto }),
  deleteGalleryPhoto: route({ method: 'DELETE', path: '/api/gallery/:id', auth: 'admin', response: Ok }),

  getLive: route({ method: 'GET', path: '/api/live', auth: 'user', response: LiveSnapshot }),
  liveCommand: route({ method: 'POST', path: '/api/live/command', auth: 'admin', body: LiveCommand, response: LiveSnapshot }),

  react: route({ method: 'POST', path: '/api/reactions', auth: 'user', body: ReactionBody, response: Ok }),

  /** The caller's super celebrations (the host's: everyone's) and what the TV plays. */
  getSuperCelebrations: route({ method: 'GET', path: '/api/super-celebrations', auth: 'user', response: SuperCelebrationState }),
  /** Queues a video of the caller, and a teammate if they pick one. One at a time per player: queued or generating. */
  createSuperCelebration: route({
    method: 'POST',
    path: '/api/super-celebrations',
    auth: 'user',
    body: CreateSuperCelebrationBody,
    response: SuperCelebration,
  }),
  /** Cancels a queued one, or deletes a finished or failed one. One being generated can't be stopped. */
  deleteSuperCelebration: route({ method: 'DELETE', path: '/api/super-celebrations/:id', auth: 'user', response: Ok }),
  /** Books a ready video on the TV, after whatever is already booked. */
  showSuperCelebration: route({ method: 'POST', path: '/api/super-celebrations/:id/show', auth: 'user', response: SuperCelebrationState }),
  /** The host takes whatever is on the TV off it; anything booked after it moves up. */
  skipSuperCelebration: route({ method: 'POST', path: '/api/super-celebrations/skip', auth: 'admin', response: SuperCelebrationState }),
  /** Pauses super celebrations on the TV (taking off whatever plays), or lets them back on. */
  pauseSuperCelebrations: route({
    method: 'PUT',
    path: '/api/super-celebrations/paused',
    auth: 'admin',
    body: PauseSuperCelebrationsBody,
    response: SuperCelebrationState,
  }),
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
export type RouteQuery<R extends RouteDef> = R['query'] extends z.ZodType ? z.input<R['query']> : undefined;

/** `?a=1&b=2` from the defined values, or '' when there are none. */
export function buildQuery(query: Record<string, string | undefined> | undefined): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) if (value !== undefined && value !== '') params.set(key, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function buildPath<P extends string>(path: P, params: PathParams<P>): string {
  return path.replace(/:([A-Za-z]+)/g, (_match, key: string) => {
    const value = (params as Record<string, string>)[key];
    if (value === undefined) throw new Error(`Missing path param "${key}" for ${path}`);
    return encodeURIComponent(value);
  });
}
