// Loads teams, players, and games from a JSON file into a running PartyHQ server through
// its HTTP API. Safe to run again: it matches games by name, players by username, and teams by
// name or, for a renamed team, by the players already on it. Games end up in the file's order.
// Signs in as the room's host with a one-minute launch pass, the way the admin portal's Open buttons do.
// Usage: tsx src/seed.ts <room> <file.json>
import { readFileSync } from 'node:fs';
import { createLaunchToken, openDb, players as playerRows, roomByName } from '@playgiving/db';
import {
  buildPath,
  CreateGameBody,
  HexColor,
  Pin,
  RoomName,
  routes,
  TEAM_COLORS,
  Username,
  type PathParams,
  type RouteBody,
  type RouteDef,
  type RouteResponse,
} from '@playgiving/shared';
import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { loadConfig } from './config.ts';

const SeedPlayer = z.union([
  z
    .string()
    .trim()
    .min(1)
    .transform((name) => ({ name, username: undefined, pin: undefined })),
  z.object({ name: z.string().trim().min(1), username: Username.optional(), pin: Pin.optional() }),
]);

const SeedFile = z.object({
  eventTitle: z.string().optional(),
  prizeText: z.string().optional(),
  pin: Pin.default('1234'),
  teams: z
    .array(z.object({ name: z.string().trim().min(1), color: HexColor.optional(), emoji: z.string().optional(), players: z.array(SeedPlayer).default([]) }))
    .default([]),
  games: z
    .array(
      CreateGameBody.extend({
        /** The lineup, by username. Left out, everyone plays. */
        players: z.array(z.string()).optional(),
      }),
    )
    .default([]),
});

/** "Aunt Jo-Ann" becomes "aunt.jo-ann", within the server's username rules. */
function usernameFor(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24);
  return base.length >= 2 ? base : `player.${base}`;
}

const config = loadConfig();
const base = `http://127.0.0.1:${config.port}`;
let cookie = '';

async function call<R extends RouteDef>(route: R, options: { params?: PathParams<R['path']>; body?: RouteBody<R> } = {}): Promise<RouteResponse<R>> {
  const url = base + buildPath(route.path, (options.params ?? {}) as PathParams<R['path']>);
  const response = await fetch(url, {
    method: route.method,
    headers: { cookie, ...(options.body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(`${route.method} ${route.path} failed (${response.status}): ${(payload as { error?: string } | null)?.error ?? 'no details'}`);
  cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
  return route.response.parse(payload) as RouteResponse<R>;
}

const [roomArg, file] = process.argv.slice(2);
if (!roomArg || !file) {
  console.error('Usage: just seed <room> [file.json]');
  process.exit(1);
}
const seed = SeedFile.parse(JSON.parse(readFileSync(file, 'utf8')));

try {
  await call(routes.health);
} catch {
  console.error(`PartyHQ is not running on port ${config.port}. Start it with "just dev" or "just start", then run "just seed" again.`);
  process.exit(1);
}
const host = await (async () => {
  const { db, close } = await openDb(config.dataDir);
  try {
    const room = roomByName(db, RoomName.parse(roomArg));
    if (!room) throw new Error(`No room named "${roomArg}". Make it in the admin portal (/admin) first.`);
    const row = db
      .select()
      .from(playerRows)
      .where(and(eq(playerRows.roomId, room.id), eq(playerRows.role, 'admin')))
      .orderBy(desc(isNotNull(playerRows.accountId)), asc(playerRows.createdAt))
      .get();
    if (!row) throw new Error(`Room "${room.name}" has no host to sign in as.`);
    return { username: row.username, token: createLaunchToken(db, row.id) };
  } finally {
    close();
  }
})().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
await call(routes.launch, { body: { token: host.token } });

const tally = { teams: [0, 0], players: [0, 0], games: [0, 0] };
const count = (kind: keyof typeof tally, created: boolean) => tally[kind][created ? 0 : 1]!++;

if (seed.eventTitle !== undefined || seed.prizeText !== undefined) {
  await call(routes.updateSettings, { body: { eventTitle: seed.eventTitle, prizeText: seed.prizeText } });
}

const teams = await call(routes.listTeams);
const players = await call(routes.listPlayers);
const logins: string[] = [];

/** The team with this name, or else the one most of these players are already on (a rename). */
function matchTeam(entry: (typeof seed.teams)[number], claimed: Set<string>) {
  const byName = teams.find((t) => t.name.toLowerCase() === entry.name.toLowerCase());
  if (byName) return byName;
  const usernames = entry.players.map((member) => member.username ?? usernameFor(member.name));
  const onTeam = (teamId: string) => players.filter((p) => p.teamId === teamId && usernames.includes(p.username)).length;
  const best = teams.filter((t) => !claimed.has(t.id)).sort((a, b) => onTeam(b.id) - onTeam(a.id))[0];
  return best && onTeam(best.id) * 2 > usernames.length ? best : undefined;
}

const claimed = new Set<string>();
for (const [i, entry] of seed.teams.entries()) {
  const look = { color: entry.color ?? TEAM_COLORS[i % TEAM_COLORS.length]!, emoji: entry.emoji ?? '🦃' };
  const existing = matchTeam(entry, claimed);
  if (existing) claimed.add(existing.id);
  const team = existing
    ? await call(routes.updateTeam, { params: { id: existing.id }, body: { name: entry.name, ...look } })
    : await call(routes.createTeam, { body: { name: entry.name, ...look } });
  count('teams', !existing);

  for (const member of entry.players) {
    const username = member.username ?? usernameFor(member.name);
    const pin = member.pin ?? seed.pin;
    const found = players.find((p) => p.username === username);
    if (username === host.username) {
      if (found) await call(routes.updatePlayer, { params: { id: found.id }, body: { name: member.name, teamId: team.id } });
      logins.push(`${member.name.padEnd(20)} ${username.padEnd(16)} (host, PIN unchanged)  ${entry.name}`);
      continue;
    }
    // Changing a PIN logs that player out, so a rerun only resets PINs the file names per player.
    if (found) await call(routes.updatePlayer, { params: { id: found.id }, body: { name: member.name, teamId: team.id, ...(member.pin ? { pin } : {}) } });
    else await call(routes.createPlayer, { body: { name: member.name, username, pin, role: 'player', teamId: team.id } });
    count('players', !found);
    logins.push(`${member.name.padEnd(20)} ${username.padEnd(16)} PIN ${pin.padEnd(17)} ${entry.name}`);
  }
}

const games = await call(routes.listGames);
const everyone = await call(routes.listPlayers);
const seeded: string[] = [];
for (const { players: lineup, ...entry } of seed.games) {
  const existing = games.find((g) => g.name.toLowerCase() === entry.name.toLowerCase());
  // A rerun keeps the checkmarks on materials the file still lists.
  const materials = entry.materials.map((m) => ({ ...m, ready: existing?.materials.find((had) => had.name === m.name)?.ready ?? false }));
  const game = existing
    ? await call(routes.updateGame, { params: { id: existing.id }, body: { ...entry, materials } })
    : await call(routes.createGame, { body: entry });
  const participants =
    lineup?.map((username) => {
      const player = everyone.find((p) => p.username === username);
      if (!player) throw new Error(`${entry.name}: no player with username "${username}"`);
      return player.id;
    }) ?? null;
  await call(routes.updateGame, { params: { id: game.id }, body: { participants } });
  seeded.push(game.id);
  count('games', !existing);
}
// The file's games first, in its order; any others the host added keep their order after them.
const rest = (await call(routes.listGames)).map((g) => g.id).filter((id) => !seeded.includes(id));
if (seeded.length) await call(routes.reorderGames, { body: { ids: [...seeded, ...rest] } });

const line = (kind: keyof typeof tally) => `${tally[kind][0]} created, ${tally[kind][1]} updated`;
console.log(`Teams: ${line('teams')}. Players: ${line('players')}. Games: ${line('games')}.`);
if (logins.length) console.log(`\n${'Name'.padEnd(20)} ${'Username'.padEnd(16)} ${'PIN'.padEnd(21)} Team\n${logins.join('\n')}`);
