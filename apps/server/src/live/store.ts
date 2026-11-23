import {
  applyLiveCommand,
  GameId,
  INITIAL_LIVE_STATE,
  LiveState,
  PlayerId,
  isElimination,
  TeamId,
  type LiveCommand,
  type LiveGame,
  type LiveResult,
  type LiveSnapshot,
  type Roster,
} from '@playgiving/shared';
import { asc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { kvGet, kvSet } from '../db/kv.ts';
import { games, players, teams } from '../db/schema.ts';
import { getSong } from '../settings/store.ts';

const KEY = 'live';

/** The live show state: in memory for speed, mirrored to kv so a restart resumes on the same screen. */
export class LiveStore {
  private state: LiveState;
  private listeners: Array<(snapshot: LiveSnapshot) => void> = [];

  constructor(
    private readonly db: Db,
    private readonly now: () => number = Date.now,
  ) {
    this.state = this.load();
  }

  snapshot(): LiveSnapshot {
    return { state: this.state, serverNow: this.now() };
  }

  onChange(listener: (snapshot: LiveSnapshot) => void): void {
    this.listeners.push(listener);
  }

  command(command: LiveCommand): LiveResult {
    const result = applyLiveCommand(this.state, command, { now: this.now(), game: (gameId) => this.game(gameId), random: Math.random });
    if (result.ok) this.set(result.state);
    return result;
  }

  /** Called when a game is deleted: sends the show back to the lobby if it was on that game. */
  dropGame(gameId: GameId): void {
    if ('gameId' in this.state && this.state.gameId === gameId) this.set(INITIAL_LIVE_STATE);
  }

  private set(state: LiveState): void {
    this.state = state;
    kvSet(this.db, KEY, state);
    const snapshot = this.snapshot();
    for (const listener of this.listeners) listener(snapshot);
  }

  private game(gameId: GameId): LiveGame | null {
    const row = this.db.select().from(games).where(eq(games.id, gameId)).get();
    if (!row) return null;
    const rosters = this.rosters(row.participants);
    // In an elimination game a team with nobody playing would never go out, and so would win.
    const teamIds = isElimination(row.gameType) ? rosters.filter((r) => r.playerIds.length > 0).map((r) => r.teamId) : this.teamIds(row.participants, rosters);
    return { type: row.gameType, playMode: row.playMode, durationMs: row.durationSec * 1000, teamIds, words: row.words, rosters, hasMusic: this.hasMusic(row) };
  }

  /** Whether the game plays a song: its own, or the default one, unless it is set to no music. */
  private hasMusic(row: typeof games.$inferSelect): boolean {
    return !row.noMusic && (row.musicPath !== null || row.musicYoutubeId !== null || getSong(this.db, 'defaultMusic') !== null);
  }

  /** Every team, in order, with its players: all of them, or only the ones the host picked. */
  private rosters(participants: string[] | null): Roster[] {
    const all = this.db.select({ id: teams.id }).from(teams).orderBy(asc(teams.sortOrder)).all();
    const picked = participants && new Set(participants);
    const members = this.db.select({ id: players.id, teamId: players.teamId }).from(players).all();
    return all.map((team) => ({
      teamId: TeamId.parse(team.id),
      playerIds: members.filter((p) => p.teamId === team.id && (!picked || picked.has(p.id))).map((p) => PlayerId.parse(p.id)),
    }));
  }

  /** The teams in a game's lineup: every team, or the teams of the players the host picked. */
  private teamIds(participants: string[] | null, rosters: Roster[]): TeamId[] {
    return participants ? rosters.filter((r) => r.playerIds.length > 0).map((r) => r.teamId) : rosters.map((r) => r.teamId);
  }

  private load(): LiveState {
    const parsed = LiveState.safeParse(kvGet(this.db, KEY));
    if (!parsed.success) return INITIAL_LIVE_STATE;
    const state = parsed.data;
    return 'gameId' in state && this.game(state.gameId) === null ? INITIAL_LIVE_STATE : state;
  }
}
