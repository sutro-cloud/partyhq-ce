import { routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

const team = async (name: string, size: number) => {
  const { id } = (await t.call(routes.createTeam, { cookie, body: { name, color: '#ff4d4d' } })).body;
  const players: string[] = [];
  for (let i = 1; i <= size; i++)
    players.push(
      (await t.call(routes.createPlayer, { cookie, body: { name: `${name} ${i}`, username: `${name.toLowerCase()}.${i}`, pin: '1234', teamId: id } })).body.id,
    );
  return players;
};
const game = async (name: string, body: Record<string, unknown> = {}) => (await t.call(routes.createGame, { cookie, body: { name, ...body } })).body;

describe('players per team', () => {
  it('is a number, all, or not set, on a game and from the library', async () => {
    expect((await game('Unset')).playersPerTeam).toBeNull();
    const two = await game('Two', { playersPerTeam: 2 });
    expect(two.playersPerTeam).toBe(2);
    expect((await t.call(routes.updateGame, { cookie, params: { id: two.id }, body: { playersPerTeam: 'all' } })).body.playersPerTeam).toBe('all');
    expect((await t.call(routes.updateGame, { cookie, params: { id: two.id }, body: { playersPerTeam: null } })).body.playersPerTeam).toBeNull();
    expect((await t.call(routes.updateGame, { cookie, params: { id: two.id }, body: { playersPerTeam: 0 } })).status).toBe(400);
    const fromLibrary = (await t.call(routes.createGameFromTemplate, { cookie, body: { templateId: 'copy-that' } })).body;
    expect(fromLibrary.playersPerTeam).toBe(1);
    await Promise.all([two, fromLibrary].map((g) => t.call(routes.deleteGame, { cookie, params: { id: g.id } })));
  });

  it('deals lineups at random to the games still to play, spreading turns and leaving the rest alone', async () => {
    const [red1, red2, red3] = await team('Red', 3);
    const [blue1, blue2] = await team('Blue', 2);
    const one = await game('One each', { playersPerTeam: 1 });
    const all = await game('Everyone', { playersPerTeam: 'all' });
    const handPicked = await game('Hand picked');
    await t.call(routes.updateGame, { cookie, params: { id: handPicked.id }, body: { participants: [red1] } });
    const played = await game('Played', { playersPerTeam: 2 });
    await t.call(routes.updateGame, { cookie, params: { id: played.id }, body: { participants: [red1, red2, blue1], completed: true } });
    const onTv = await game('On the TV', { playersPerTeam: 1 });
    await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: onTv.id } });

    const dealt = (await t.call(routes.dealLineups, { cookie })).body as { id: string; participants: string[] | null }[];
    const lineup = (id: string) => dealt.find((g) => g.id === id)!.participants;
    // Whoever has not played yet goes first.
    expect(lineup(one.id)!.sort()).toEqual([red3, blue2].sort());
    expect(lineup(all.id)).toBeNull();
    expect(lineup(handPicked.id)).toEqual([red1]);
    expect(lineup(played.id)!.sort()).toEqual([red1, red2, blue1].sort());
    expect(lineup(onTv.id)).toBeNull();
    expect((await t.call(routes.dealLineups, { cookie: t.cookieFor('red.1') })).status).toBe(403);
  });
});
