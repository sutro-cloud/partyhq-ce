import { z } from 'zod';
import { GameId, PlayerId, TeamId, TiebreakId } from './ids.ts';
import { GameTranslations, SettingsTranslations } from './i18n/content.ts';
import { DEFAULT_LANGUAGE, Language } from './i18n/languages.ts';
import { PlayersPerTeam } from './lineups.ts';
import { Material } from './materials.ts';
import { CheckpointRanking, GameType, PlayMode, WordPool } from './gameTypes.ts';
import { ReactionKind } from './reactions.ts';
import { SceneKey } from './scenes.ts';

export const Role = z.enum(['admin', 'player']);
export type Role = z.infer<typeof Role>;

export const AvatarJob = z.discriminatedUnion('status', [
  z.object({ status: z.literal('idle') }),
  z.object({ status: z.literal('generating') }),
  z.object({ status: z.literal('failed'), error: z.string() }),
]);
export type AvatarJob = z.infer<typeof AvatarJob>;

export const Player = z.object({
  id: PlayerId,
  name: z.string(),
  username: z.string(),
  role: Role,
  teamId: TeamId.nullable(),
  photoUrl: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  avatarJob: AvatarJob,
  /** The player's own animated face for each reaction, drawn from their avatar. Missing ones fall back to the avatar. */
  reactionFaces: z.partialRecord(ReactionKind, z.string()),
  /** The language the player picked for their phone; null follows the room's language. */
  language: Language.nullable(),
});
export type Player = z.infer<typeof Player>;

export const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'colorFormat');

export const Team = z.object({
  id: TeamId,
  name: z.string(),
  color: HexColor,
  emoji: z.string(),
  sortOrder: z.number().int(),
});
export type Team = z.infer<typeof Team>;

export const TEAM_COLORS = ['#ff4d4d', '#2fa8ff', '#ffc93c', '#4cd964', '#9b5de5', '#ff8c42', '#ff6fb5', '#2ec4b6'] as const;

export const GameVideo = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('youtube'), youtubeId: z.string() }),
  /**
   * An Instagram link the server is downloading (or failed to download). Until it is a file,
   * Instagram's embed player shows it, and that player cannot be paused or seeked remotely.
   */
  z.object({
    kind: z.literal('instagram'),
    instagramId: z.string(),
    download: z.discriminatedUnion('status', [z.object({ status: z.literal('downloading') }), z.object({ status: z.literal('failed'), error: z.string() })]),
  }),
  /** A video file on the server: uploaded, or downloaded from `source` (an Instagram link). */
  z.object({ kind: z.literal('file'), url: z.string(), source: z.string().nullable() }),
]);
export type GameVideo = z.infer<typeof GameVideo>;

/**
 * A YouTube song's audio, which the server downloads so the TV can play it like a file. Until it
 * is ready, or if YouTube refuses, the TV falls back to YouTube's own player in a corner.
 */
export const SongAudio = z.discriminatedUnion('state', [
  z.object({ state: z.literal('downloading') }),
  z.object({ state: z.literal('ready'), url: z.string() }),
  z.object({ state: z.literal('failed'), error: z.string() }),
]);
export type SongAudio = z.infer<typeof SongAudio>;

/** A song: an uploaded audio file, or a YouTube video played for its sound. */
export const Song = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), url: z.string(), name: z.string() }),
  z.object({ kind: z.literal('youtube'), youtubeId: z.string(), audio: SongAudio }),
]);
export type Song = z.infer<typeof Song>;

export const DurationSec = z.number().int().min(5).max(3600);

export const Game = z.object({
  id: GameId,
  name: z.string(),
  /** The game's badge: on its cards, the TV, and the leaderboard's wins. */
  emoji: z.string(),
  instructions: z.string(),
  type: GameType,
  /** All teams at once, or one at a time. Round robin ignores it. */
  playMode: PlayMode,
  /** The countdown length, or for a stopwatch game, its time limit. */
  durationSec: DurationSec,
  /** How checkpoints turn into places. */
  ranking: CheckpointRanking,
  /** Words and phrases to draw from, for a Guess the word game; the actions, for random action. */
  words: WordPool,
  /** Random action's throw-off words: drawn only by the host's throw-off button, never by the main one. */
  decoys: WordPool,
  /** Random action: each action's voice clip, by action, once it is made. */
  speech: z.record(z.string(), z.string()),
  scene: SceneKey,
  video: GameVideo.nullable(),
  /** The game's own song; without one, it plays the default song from Settings. */
  music: Song.nullable(),
  /** No song at all for this game, not even the default. */
  noMusic: z.boolean(),
  sortOrder: z.number().int(),
  /** Set by the host, and automatically when results are saved. Points never depend on it. */
  completed: z.boolean(),
  /** Who plays this game; null means everyone on a team. */
  participants: z.array(PlayerId).nullable(),
  /** How many players each team sends, for picking lineups at random; null leaves the game out of that. */
  playersPerTeam: PlayersPerTeam.nullable(),
  /** The host's checklist of what the game needs; empty for a game that needs nothing. */
  materials: z.array(Material),
  /** The name and instructions in the room's other languages, made by AI from the host's text. */
  translations: GameTranslations,
});
export type Game = z.infer<typeof Game>;

export const GameResult = z.object({
  gameId: GameId,
  teamId: TeamId,
  rank: z.number().int().min(1),
});
export type GameResult = z.infer<typeof GameResult>;

/**
 * A game from the room played again to settle teams tied on points. It never scores: its places only order the teams it
 * was played for, and only while they are still tied on the points it settled.
 */
export const Tiebreak = z.object({
  id: TiebreakId,
  /** The room's game that was played; null once that game is deleted, and the result still stands. */
  gameId: GameId.nullable(),
  /** The teams that were tied. */
  teamIds: z.array(TeamId).min(2),
  /** The points they were tied on. */
  points: z.number().int(),
  /** Who played, picked by the host from those teams. */
  participants: z.array(PlayerId).min(1),
  /** The places among those teams, once the host saves them. */
  ranks: z.array(z.object({ teamId: TeamId, rank: z.number().int().min(1) })).nullable(),
  createdAt: z.number(),
});
export type Tiebreak = z.infer<typeof Tiebreak>;

export const JOIN_MESSAGE_MAX = 100;

export const Settings = z.object({
  /** The room's language: the TV speaks it, phones start in it, and the host writes the games in it. */
  language: Language,
  /** The other languages the host's text is translated into, for phones set to them. */
  translationLanguages: z.array(Language).max(9),
  eventTitle: z.string().min(1).max(60),
  prizeText: z.string().max(200),
  pointsByRank: z.array(z.number().int().min(0).max(1000)).min(1).max(12),
  /** How long a phone waits between reactions. 0 lets players react as fast as they can tap. */
  reactionCooldownSec: z.number().int().min(0).max(600),
  /** Players may make AI celebration videos and play them on the TV. Experimental. */
  superCelebrations: z.boolean(),
  /** The party's Wi-Fi, shown with a QR code in the TV lobby so guests can join it; an empty name shows nothing. */
  wifiName: z.string().trim().max(32),
  wifiPassword: z.string().max(63),
  /** The host's own words beside the game's address on the TV (where to sit, the house rules); empty shows nothing. */
  joinMessage: z.string().trim().max(JOIN_MESSAGE_MAX),
  /** Login offers the room's players to pick from, so guests need only the room and their PIN, not a username. */
  pickNameAtLogin: z.boolean(),
  /** The TV podium floats the room's party photos across its background. */
  podiumPhotos: z.boolean(),
  /** The song for every game that has none of its own. */
  defaultMusic: Song.nullable(),
  /** The song for the podium; none means the podium plays no music. */
  podiumMusic: Song.nullable(),
  /** The song for the TV lobby; none means the lobby is quiet. */
  lobbyMusic: Song.nullable(),
  /** The song for the TV's tour of the app; none means the tour is quiet. */
  tourMusic: Song.nullable(),
  /** The title, prize, and join message in the translation languages, made by AI. */
  translations: SettingsTranslations,
});
export type Settings = z.infer<typeof Settings>;

/** What a game plays: nothing if it is set to no music, else its own song, else the default. */
export const gameSong = (game: Pick<Game, 'music' | 'noMusic'>, settings: Pick<Settings, 'defaultMusic'>): Song | null =>
  game.noMusic ? null : (game.music ?? settings.defaultMusic);

/**
 * Where a game's song comes from: its own song, the default from Settings, no music on purpose, or nothing because it
 * would play the default and Settings has none.
 */
export type GameSongSource = 'own' | 'default' | 'off' | 'missing';
export const gameSongSource = (game: Pick<Game, 'music' | 'noMusic'>, settings: Pick<Settings, 'defaultMusic'>): GameSongSource =>
  game.noMusic ? 'off' : game.music ? 'own' : settings.defaultMusic ? 'default' : 'missing';

export const DEFAULT_SETTINGS: Settings = {
  language: DEFAULT_LANGUAGE,
  translationLanguages: [],
  eventTitle: 'The Hunger Games',
  prizeText: '',
  pointsByRank: [10, 6, 3, 1],
  reactionCooldownSec: 4,
  superCelebrations: true,
  wifiName: '',
  wifiPassword: '',
  joinMessage: '',
  pickNameAtLogin: false,
  podiumPhotos: false,
  defaultMusic: null,
  podiumMusic: null,
  lobbyMusic: null,
  tourMusic: null,
  translations: {},
};
