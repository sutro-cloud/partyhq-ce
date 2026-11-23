import type { ReactionKind } from '@playgiving/shared';
import { integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const createdAt = () =>
  integer('created_at')
    .notNull()
    .$defaultFn(() => Date.now());

/** A party. Everything else (players, teams, games, scores, settings, the live show) belongs to one. */
export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  /** What people type at login, lowercase. */
  name: text('name').notNull().unique(),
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
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('players_room_username_unique').on(table.roomId, table.username)],
);

export const games = sqliteTable('games', {
  id: text('id').primaryKey(),
  roomId: roomId(),
  name: text('name').notNull(),
  emoji: text('emoji').notNull().default('🏆'),
  tagline: text('tagline').notNull(),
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

export const sessions = sqliteTable('sessions', {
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
