import type { Db } from '@playgiving/db';
import {
  buildPath,
  routes,
  TEAM_COLORS,
  type GameTemplate,
  type PathParams,
  type RouteBody,
  type RouteDef,
  type RouteResponse,
  type Team,
} from '@playgiving/shared';
import type { FastifyInstance } from 'fastify';
import { nameProblem } from './rooms.ts';

/** Every player's PIN in a demo room, the host's included. */
export const DEMO_PIN = '1234';
const TEAMS = 3;
/** Each team's size, the host counted on the first team. */
const TEAM_SIZE = 4;
const GAMES = 10;

const TEAM_LOOKS = [
  { name: 'Couch Potatoes', emoji: '🥔' },
  { name: 'Snack Attack', emoji: '🍿' },
  { name: 'Remote Controllers', emoji: '📺' },
  { name: 'Party Animals', emoji: '🦜' },
  { name: 'Night Owls', emoji: '🦉' },
  { name: 'Pie Hards', emoji: '🥧' },
];
/** First names from around the world, plain letters only so each one is also its player's username. */
const NAMES = (
  'Amara Bruno Chen Dalia Elif Farah Gus Hana Ivan Jada Kenji Lena Mateo Nia Omar Priya Quinn Rosa Sven Tariq Uma Vera Wes Ximena ' +
  'Yusuf Zoe Aiko Diego Ines Kofi Luca Maya Noor Oscar Rafa Sofia Theo Valentina Wanjiru Yara'
).split(' ');

/** `count` items of `items` in a random order, none twice. */
function sample<T>(items: readonly T[], count: number, random: () => number): T[] {
  return items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, count)
    .map(({ item }) => item);
}

/** `demo`, or `demo-2`, `demo-3`, … when another room already has it. Room names are unique across the server. */
export function demoRoomName(db: Db): string {
  for (let n = 1; n <= 100; n++) {
    const name = n === 1 ? 'demo' : `demo-${n}`;
    if (!nameProblem(db, name)) return name;
  }
  throw new Error('Every demo room name up to demo-100 is taken.');
}

type Call = <R extends RouteDef>(route: R, options?: { params?: PathParams<R['path']>; body?: RouteBody<R> }) => Promise<RouteResponse<R>>;

/**
 * Calls the game's own routes in this process, keeping the session cookie the way a browser would, so a demo room is
 * filled by the same checks, translations, and live updates as one a host fills by hand.
 */
function inProcess(app: FastifyInstance): Call {
  const cookies = new Map<string, string>();
  return async function call<R extends RouteDef>(route: R, options: { params?: PathParams<R['path']>; body?: RouteBody<R> } = {}): Promise<RouteResponse<R>> {
    const response = await app.inject({
      method: route.method,
      url: buildPath(route.path, (options.params ?? {}) as PathParams<R['path']>),
      headers: { cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; ') },
      ...(options.body !== undefined && { payload: options.body as object }),
    });
    for (const cookie of response.cookies) cookies.set(cookie.name, cookie.value);
    if (response.statusCode >= 400)
      throw new Error(`${route.method} ${route.path} failed while filling the demo room (${response.statusCode}): ${response.body}`);
    return route.response.parse(response.json()) as RouteResponse<R>;
  };
}

/**
 * Fills a new room as its host: the title "Demo", three teams of four (the host on the first), players with made-up
 * names and PIN 1234, ten games from the library, and lineups dealt so everyone plays about as often.
 */
export async function fillDemoRoom(app: FastifyInstance, launchToken: string, random: () => number = Math.random): Promise<void> {
  const call = inProcess(app);
  const { player: host } = await call(routes.launch, { body: { token: launchToken } });
  await call(routes.updateSettings, { body: { eventTitle: 'Demo' } });

  const teams: Team[] = [];
  for (const [i, look] of sample(TEAM_LOOKS, TEAMS, random).entries()) {
    teams.push(await call(routes.createTeam, { body: { ...look, color: TEAM_COLORS[i % TEAM_COLORS.length] ?? TEAM_COLORS[0] } }));
  }
  const [first] = teams;
  if (!first) throw new Error('The demo room has no team.');
  await call(routes.updatePlayer, { params: { id: host.id }, body: { teamId: first.id } });

  // Seats after the host's, dealt round the teams from the second, so the first ends up with the host plus the rest.
  const seats = teams.length * TEAM_SIZE - 1;
  const names = sample(
    NAMES.filter((name) => name.toLowerCase() !== host.username),
    seats,
    random,
  );
  for (const [i, name] of names.entries()) {
    const team = teams[(i + 1) % teams.length] ?? first;
    await call(routes.createPlayer, { body: { name, username: name.toLowerCase(), pin: DEMO_PIN, role: 'player', teamId: team.id } });
  }

  const { templates } = await call(routes.listGameTemplates);
  for (const template of sample<GameTemplate>(templates, GAMES, random)) {
    await call(routes.createGameFromTemplate, { body: { templateId: template.id } });
  }
  await call(routes.dealLineups);
}
