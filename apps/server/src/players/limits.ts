import { MAX_GAMES, MAX_PLAYERS, MAX_TEAM_SIZE, msg } from '@playgiving/shared';
import { count, eq } from 'drizzle-orm';
import { type Db, games, players, teams } from '@playgiving/db';
import { HttpError } from '../http-error.ts';

/** A new player needs a place in the room. */
export function requireRoomForPlayer(db: Db, roomId: string): void {
  const { n } = db.select({ n: count() }).from(players).where(eq(players.roomId, roomId)).get()!;
  if (n >= MAX_PLAYERS) throw new HttpError(409, msg('roomFull', { max: MAX_PLAYERS }));
}

/** A new game needs a place in the room. */
export function requireRoomForGame(db: Db, roomId: string): void {
  const { n } = db.select({ n: count() }).from(games).where(eq(games.roomId, roomId)).get()!;
  if (n >= MAX_GAMES) throw new HttpError(409, msg('gamesFull', { max: MAX_GAMES }));
}

/**
 * Teams stay within MAX_TEAM_SIZE after these moves: each is a player (null for a new one) and the team they go to
 * (null for none). Only a team someone moves into is checked, so a team already over the limit from before can
 * still lose players.
 */
export function requireTeamRoom(db: Db, roomId: string, moves: readonly { playerId: string | null; teamId: string | null }[]): void {
  const teamOf = new Map(
    db
      .select({ id: players.id, teamId: players.teamId })
      .from(players)
      .where(eq(players.roomId, roomId))
      .all()
      .map((p) => [p.id, p.teamId]),
  );
  let added = 0;
  for (const { playerId, teamId } of moves) teamOf.set(playerId ?? `new-${added++}`, teamId);
  const size = new Map<string, number>();
  for (const teamId of teamOf.values()) if (teamId) size.set(teamId, (size.get(teamId) ?? 0) + 1);
  const joined = new Set(moves.flatMap((m) => (m.teamId ? [m.teamId] : [])));
  const full = [...joined].find((teamId) => (size.get(teamId) ?? 0) > MAX_TEAM_SIZE);
  if (!full) return;
  const team = db.select({ name: teams.name }).from(teams).where(eq(teams.id, full)).get();
  throw new HttpError(409, msg('teamFull', { team: team?.name ?? '', max: MAX_TEAM_SIZE }));
}
