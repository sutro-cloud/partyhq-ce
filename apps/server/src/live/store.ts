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
  type OnGame,
  type Roster,
} from '@playgiving/shared';
import { and, asc, eq } from 'drizzle-orm';
import { type Db, games, players, teams, tiebreaks } from '@playgiving/db';
import { kvGet, kvSet } from '../db/kv.ts';
import { getSong } from '../settings/store.ts';

const KEY = 'live';

/** Each room's live show, made the first time anyone in the room asks for it. */
export class LiveRooms {
  private readonly stores = new Map<string, LiveStore>();
  private listeners: Array<(roomId: string, snapshot: LiveSnapshot) => void> = [];

  constructor(
    private readonly db: Db,
    private readonly now: () => number = Date.now,
  ) {}

  of(roomId: string): LiveStore {
    let store = this.stores.get(roomId);
    if (!store) {
      store = new LiveStore(this.db, roomId, this.now);
      store.onChange((snapshot) => this.listeners.forEach((listener) => listener(roomId, snapshot)));
      this.stores.set(roomId, store);
    }
    return store;
  }

  onChange(listener: (roomId: string, snapshot: LiveSnapshot) => void): void {
    this.listeners.push(listener);
  }

  /** Drops a deleted room's show. */
  forget(roomId: string): void {
    this.stores.delete(roomId);
  }
}

/** A room's live show state: in memory for speed, mirrored to kv so a restart resumes on the same screen. */
export class LiveStore {
  private state: LiveState;
  private listeners: Array<(snapshot: LiveSnapshot) => void> = [];

  constructor(
    private readonly db: Db,
    private readonly roomId: string,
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
    const result = applyLiveCommand(this.state, command, { now: this.now(), game: (on) => this.game(on), random: Math.random });
    if (result.ok) this.set(result.state);
    return result;
  }

  /** Called when a game is deleted: sends the show back to the lobby if it was on that game. */
  dropGame(gameId: GameId): void {
    if ('gameId' in this.state && this.state.gameId === gameId) this.set(INITIAL_LIVE_STATE);
  }

  private set(state: LiveState): void {
    this.state = state;
    kvSet(this.db, this.roomId, KEY, state);
    const snapshot = this.snapshot();
    for (const listener of this.listeners) listener(snapshot);
  }

  /** The game as played: its own lineup, or a tiebreaker's players from the tied teams. */
  private game({ gameId, tiebreak }: OnGame): LiveGame | null {
    const row = this.db
      .select()
      .from(games)
      .where(and(eq(games.id, gameId), eq(games.roomId, this.roomId)))
      .get();
    if (!row) return null;
    let rosters = this.rosters(row.participants);
    if (tiebreak !== null) {
      const tie = this.db
        .select()
        .from(tiebreaks)
        .where(and(eq(tiebreaks.id, tiebreak), eq(tiebreaks.roomId, this.roomId)))
        .get();
      if (tie?.gameId !== gameId) return null;
      rosters = this.rosters(tie.participants).filter((r) => tie.teamIds.includes(r.teamId));
    }
    // In an elimination game a team with nobody playing would never go out, and so would win.
    const teamIds =
      isElimination(row.gameType) || tiebreak !== null
        ? rosters.filter((r) => r.playerIds.length > 0).map((r) => r.teamId)
        : this.teamIds(row.participants, rosters);
    return {
      type: row.gameType,
      playMode: row.playMode,
      durationMs: row.durationSec * 1000,
      teamIds,
      words: row.words,
      decoys: row.decoys,
      rosters,
      hasMusic: this.hasMusic(row),
    };
  }

  /** Whether the game plays a song: its own, or the default one, unless it is set to no music. */
  private hasMusic(row: typeof games.$inferSelect): boolean {
    return !row.noMusic && (row.musicPath !== null || row.musicYoutubeId !== null || getSong(this.db, this.roomId, 'defaultMusic') !== null);
  }

  /** Every team, in order, with its players: all of them, or only the ones the host picked. */
  private rosters(participants: string[] | null): Roster[] {
    const all = this.db.select({ id: teams.id }).from(teams).where(eq(teams.roomId, this.roomId)).orderBy(asc(teams.sortOrder)).all();
    const picked = participants && new Set(participants);
    const members = this.db.select({ id: players.id, teamId: players.teamId }).from(players).where(eq(players.roomId, this.roomId)).all();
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
    const parsed = LiveState.safeParse(kvGet(this.db, this.roomId, KEY));
    if (!parsed.success) return INITIAL_LIVE_STATE;
    const state = parsed.data;
    return 'gameId' in state && this.game(state) === null ? INITIAL_LIVE_STATE : state;
  }
}
