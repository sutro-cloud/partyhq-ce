import { LANGUAGES, type GameTranslations, type ReactionKind } from '@playgiving/shared';
import { sql } from 'drizzle-orm';
import { check, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const createdAt = () =>
  integer('created_at')
    .notNull()
    .$defaultFn(() => Date.now());

/**
 * Someone who signs in to the admin service. They own rooms; guests never have one. An account
 * signs in one way: with Google (`googleSub`) or with its email and a password (`passwordHash`).
 * The two never merge, because a password account's email is never verified.
 */
export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    /** Google's stable id for the person (the ID token's `sub`); emails can change. */
    googleSub: text('google_sub').unique(),
    passwordHash: text('password_hash'),
    /** Lowercase. Unique among password accounts, since it is what they sign in with. */
    email: text('email').notNull(),
    /** The host's display name in every room the account makes. Google's name to start with; null for a new password account. */
    name: text('name'),
    /**
     * Lowercase, unique across accounts, and the host's username in every room the account makes.
     * Null until the account sets it with its display name, before its first room. Fixed once set,
     * because the host players already made carry it.
     */
    username: text('username').unique(),
    pictureUrl: text('picture_url'),
    createdAt: createdAt(),
    lastLoginAt: integer('last_login_at').notNull(),
  },
  (table) => [
    uniqueIndex('accounts_password_email_unique')
      .on(table.email)
      .where(sql`${table.passwordHash} is not null`),
    check('accounts_one_sign_in', sql`(${table.googleSub} is null) <> (${table.passwordHash} is null)`),
  ],
);

export const accountSessions = sqliteTable('account_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  accountId: text('account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});

/** A party. Everything else (players, teams, games, scores, settings, the live show) belongs to one. */
export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  /** What people type at login, lowercase. */
  name: text('name').notNull().unique(),
  /** Who manages it in the admin service. Null for a room made before the admin service, until `just assign-room` gives it to someone. */
  ownerAccountId: text('owner_account_id').references(() => accounts.id, { onDelete: 'set null' }),
  /** Set by the admin service. The game server then deletes the room's files and rows, and nobody can log in meanwhile. */
  deletedAt: integer('deleted_at'),
  createdAt: createdAt(),
});

const roomId = () =>
  text('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' });

export const teams = sqliteTable('teams', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  emoji: text('emoji').notNull(),
  sortOrder: integer('sort_order').notNull(),
  createdAt: createdAt(),
});

export const players = sqliteTable(
  'players',
  {
    id: text('id').primaryKey(),
    roomId: roomId(),
    name: text('name').notNull(),
    /** Unique within the room: two parties can each have a "gaby". */
    username: text('username').notNull(),
    pinHash: text('pin_hash').notNull(),
    role: text('role', { enum: ['admin', 'player'] }).notNull(),
    teamId: text('team_id').references(() => teams.id, { onDelete: 'set null' }),
    photoPath: text('photo_path'),
    avatarPath: text('avatar_path'),
    avatarJobStatus: text('avatar_job_status', { enum: ['idle', 'generating', 'failed'] })
      .notNull()
      .default('idle'),
    avatarJobError: text('avatar_job_error'),
    /** Upload paths of the player's reaction GIFs, by reaction. */
    reactionFaces: text('reaction_faces', { mode: 'json' }).$type<Partial<Record<ReactionKind, string>>>().notNull().default({}),
    /** The account that made this room in the admin service and plays in it as its host. */
    accountId: text('account_id').references(() => accounts.id, { onDelete: 'set null' }),
    /** The language the player picked; null follows the room's. */
    language: text('language', { enum: LANGUAGES }),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('players_room_username_unique').on(table.roomId, table.username)],
);

export const games = sqliteTable('games', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  name: text('name').notNull(),
  emoji: text('emoji').notNull().default('🏆'),
  instructions: text('instructions').notNull(),
  gameType: text('game_type', { enum: ['countdown', 'stopwatch', 'guess', 'roundrobin', 'hotpotato', 'randomaction'] })
    .notNull()
    .default('countdown'),
  playMode: text('play_mode', { enum: ['together', 'turns'] })
    .notNull()
    .default('together'),
  durationSec: integer('duration_sec').notNull(),
  ranking: text('ranking', { enum: ['first-wins', 'first-loses'] })
    .notNull()
    .default('first-wins'),
  /** The word pool for a Guess the word game. */
  words: text('words', { mode: 'json' }).$type<string[]>().notNull().default([]),
  /** Random action's throw-off words: shown only when the host asks for one, to catch players who move too soon. */
  decoys: text('decoys', { mode: 'json' }).$type<string[]>().notNull().default([]),
  scene: text('scene').notNull(),
  videoKind: text('video_kind', { enum: ['none', 'youtube', 'instagram', 'file'] })
    .notNull()
    .default('none'),
  videoRef: text('video_ref'),
  /** The link a downloaded video came from (an Instagram post), so the editor can show it. */
  videoSource: text('video_source'),
  /** An Instagram video being downloaded so the remote can control it; it plays embedded meanwhile. */
  videoJob: text('video_job', { enum: ['idle', 'downloading', 'failed'] })
    .notNull()
    .default('idle'),
  videoJobError: text('video_job_error'),
  musicPath: text('music_path'),
  musicName: text('music_name'),
  /** A YouTube video played for its sound, in place of an uploaded song. */
  musicYoutubeId: text('music_youtube_id'),
  noMusic: integer('no_music', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull(),
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
  participants: text('participants', { mode: 'json' }).$type<string[]>(),
  /** How many players each team sends: a number or `all`; null leaves the game out of random lineups. */
  playersPerTeam: text('players_per_team', { mode: 'json' }).$type<number | 'all'>(),
  /** The game's checklist of materials, each with the host's checkmark. */
  materials: text('materials', { mode: 'json' }).$type<{ id: string; name: string; perTeam: boolean; ready: boolean }[]>().notNull().default([]),
  /** The name and instructions translated by AI, by language, each with the fingerprint of its source. */
  translations: text('translations', { mode: 'json' }).$type<GameTranslations>().notNull().default({}),
  createdAt: createdAt(),
});

export const results = sqliteTable(
  'results',
  {
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    teamId: text('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    rank: integer('rank').notNull(),
  },
  (table) => [primaryKey({ columns: [table.gameId, table.teamId] })],
);

/** A room game played again to settle teams level on points. It never scores; its places only order the tied teams. */
export const tiebreaks = sqliteTable('tiebreaks', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  /** Null once the game is deleted: the tiebreaker's result still stands. */
  gameId: text('game_id').references(() => games.id, { onDelete: 'set null' }),
  teamIds: text('team_ids', { mode: 'json' }).$type<string[]>().notNull(),
  /** The points the teams were level on. */
  points: integer('points').notNull(),
  participants: text('participants', { mode: 'json' }).$type<string[]>().notNull(),
  /** Null until the host saves the places. */
  ranks: text('ranks', { mode: 'json' }).$type<{ teamId: string; rank: number }[]>(),
  createdAt: createdAt(),
});

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  playerId: text('player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});

/** A one-minute, single-use pass from the admin service that signs a browser into a room as its host. */
export const launchTokens = sqliteTable('launch_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  playerId: text('player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});

/** A room's loose state: its settings, theme, avatar style, and live show. */
export const kv = sqliteTable(
  'kv',
  {
    roomId: roomId(),
    key: text('key').notNull(),
    value: text('value', { mode: 'json' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.roomId, table.key] })],
);

/**
 * An AI celebration video starring one or two players' characters. The rows are the queue too: `queued` rows wait oldest first
 * for a free slot, and a `generating` row keeps the video AI's operation name so a restarted server
 * picks the job up where it was instead of paying for it twice.
 */
export const superCelebrations = sqliteTable('super_celebrations', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  /** Who asked for it: they can cancel it, delete it, and send it to the TV. */
  playerId: text('player_id')
    .notNull()
    .references(() => players.id, { onDelete: 'cascade' }),
  /** The one or two players whose characters star in it, whoever asked. */
  cast: text('cast', { mode: 'json' }).$type<string[]>().notNull(),
  prompt: text('prompt').notNull(),
  status: text('status', { enum: ['queued', 'generating', 'ready', 'failed'] }).notNull(),
  error: text('error'),
  /** Failed because Google's safety filters refused it: the description (or the cast) has to change, not just a retry. */
  blocked: integer('blocked', { mode: 'boolean' }).notNull().default(false),
  /** The video AI's long-running operation, once it has accepted the request. */
  operation: text('operation'),
  videoPath: text('video_path'),
  durationMs: integer('duration_ms'),
  createdAt: createdAt(),
});

/** Party photos the host uploaded for the TV podium's background: only the compressed copy, oldest first. */
export const galleryPhotos = sqliteTable('gallery_photos', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  path: text('path').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  createdAt: createdAt(),
});
