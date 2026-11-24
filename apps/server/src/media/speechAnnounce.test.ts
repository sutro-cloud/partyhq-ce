import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { routes, type ClientToServerEvents, type ServerToClientEvents } from '@playgiving/shared';
import { ensureRoom, hashPin, players } from '@playgiving/db';
import { io, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';

const apps: TestApp[] = [];
const sockets: Socket[] = [];
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.close());
  await Promise.all(apps.splice(0).map((a) => a.stop()));
});

describe('announcing finished voice clips', () => {
  it('tells only the rooms whose games say the words, once per batch, not every screen everywhere', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const t = await startTestApp({ speak: async (text) => (await gate, Buffer.from(`mp3:${text}`)) });
    apps.push(t);
    await t.app.listen({ port: 0, host: '127.0.0.1' });
    const url = `http://127.0.0.1:${(t.app.server.address() as AddressInfo).port}`;

    const otherRoom = ensureRoom(t.db, 'cousins');
    t.db
      .insert(players)
      .values({ id: randomUUID(), roomId: otherRoom, name: 'Boss', username: 'boss', pinHash: await hashPin('1234'), role: 'admin' })
      .run();
    const [here, there] = [t.hostCookie(), t.cookieFor('boss', otherRoom)];

    /** Every `games` change a room's screen hears. */
    const listen = async (cookie: string) => {
      const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, { extraHeaders: { cookie }, transports: ['websocket'], reconnection: false });
      sockets.push(socket);
      const heard: string[] = [];
      await new Promise((resolve) => socket.once('live:state', resolve));
      socket.on('data:changed', ({ entity }) => entity === 'games' && heard.push(entity));
      return heard;
    };
    const [heardHere, heardThere] = [await listen(here), await listen(there)];

    await t.call(routes.createGame, { cookie: here, body: { name: 'Simon Says', type: 'randomaction', words: ['TURKEY!', 'GRAVY!'] } });
    await new Promise((resolve) => setTimeout(resolve, 100));
    heardHere.length = 0;
    release();
    // Both clips finish together; the announcement waits a second to batch them.
    await new Promise((resolve) => setTimeout(resolve, 1400));

    expect(heardHere).toEqual(['games']);
    expect(heardThere).toEqual([]);
    const game = (await t.call(routes.listGames, { cookie: here })).body[0];
    expect(Object.keys(game.speech).sort()).toEqual(['GRAVY!', 'TURKEY!']);
  });
});
