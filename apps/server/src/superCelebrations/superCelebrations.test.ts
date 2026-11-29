import { randomUUID } from 'node:crypto';
import { SUPER_CELEBRATIONS_MAX, SUPER_CELEBRATIONS_PER_PLAYER_MAX, routes } from '@playgiving/shared';
import { players, superCelebrations } from '@playgiving/db';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Realtime } from '../realtime/socket.ts';
import { Uploads } from '../media/uploads.ts';
import { file, startTestApp, type TestApp } from '../test-helpers.ts';
import { SuperCelebrationService } from './service.ts';
import { BLOCKED_MESSAGE, VideoFailure, type VideoMaker, type VideoRequest } from './omni.ts';

/** Jobs settle in the background, which is slow while the whole suite runs at once. */
const eventually = <T>(check: () => T | Promise<T>) => vi.waitFor(check, { timeout: 8000, interval: 50 });

const apps: TestApp[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.stop()));
});

/** A video AI whose jobs finish only when the test says so. */
function fakeMaker() {
  const requests: VideoRequest[] = [];
  const pending = new Map<string, { resolve: (mp4: Buffer) => void; reject: (error: Error) => void }>();
  const maker: VideoMaker = {
    submit: async (request) => {
      requests.push(request);
      return `operations/${requests.length}`;
    },
    collect: (operation) => new Promise((resolve, reject) => pending.set(operation, { resolve, reject })),
  };
  const finish = (operation: string, outcome: Buffer | Error) => {
    const job = pending.get(operation)!;
    pending.delete(operation);
    if (outcome instanceof Error) job.reject(outcome);
    else job.resolve(outcome);
  };
  /** Finishes the job whose prompt mentions `text`: jobs reach the AI in whatever order their images are ready. */
  const finishFor = (text: string, outcome: Buffer | Error) => finish(`operations/${requests.findIndex((r) => r.prompt.includes(text)) + 1}`, outcome);
  return { maker, requests, pending, finish, finishFor };
}

const png = (color: string) =>
  sharp({ create: { width: 64, height: 64, channels: 4, background: color } })
    .png()
    .toBuffer();

async function setup({ concurrency = 3, maker = fakeMaker() as ReturnType<typeof fakeMaker> | null } = {}) {
  const t = await startTestApp({ makeVideo: maker?.maker ?? null, env: { VIDEO_CONCURRENCY: String(concurrency) } });
  apps.push(t);
  const host = t.hostCookie();
  const team = (await t.call(routes.createTeam, { cookie: host, body: { name: 'Gravy', color: '#ff4d4d' } })).body;
  const other = (await t.call(routes.createTeam, { cookie: host, body: { name: 'Pie', color: '#2fa8ff' } })).body;
  /** A player with an avatar, on the first team unless told otherwise. */
  const player = async (username: string, { teamId = team.id, avatar = true } = {}) => {
    const row = (await t.call(routes.createPlayer, { cookie: host, body: { name: username.toUpperCase(), username, pin: '1234', teamId } })).body;
    if (avatar)
      await t.call(routes.uploadPlayerAvatar, { cookie: host, params: { id: row.id }, body: file(`${username}.png`, 'image/png', await png('#88aaff')) });
    return { ...row, cookie: t.cookieFor(username) };
  };
  const state = async (cookie: string) => (await t.call(routes.getSuperCelebrations, { cookie })).body;
  /** Asks for a video as `who`, starring `cast` (just them unless told otherwise). */
  const request = (who: { cookie: string; id: string }, prompt = 'Dancing on a giant pumpkin pie', cast: string[] = [who.id]) =>
    t.call(routes.createSuperCelebration, { cookie: who.cookie, body: { prompt, cast } });
  return { t, host, team, other, player, state, request, maker };
}

// Each test uploads avatars and prepares them for the video AI, which is slow while the whole suite runs.
describe('super celebrations', { timeout: 20_000 }, () => {
  it('makes at most the configured number at once and lines up the rest', async () => {
    const { player, request, state, maker } = await setup({ concurrency: 2 });
    const people = await Promise.all(['ann', 'bob', 'cat', 'dan'].map((name) => player(name)));
    for (const p of people) expect((await request(p, `${p.username} dances`)).status).toBe(200);

    await eventually(() => expect(maker!.requests).toHaveLength(2));
    const jobs = await Promise.all(people.map(async (p) => (await state(p.cookie)).items[0].job));
    expect(jobs).toEqual([{ status: 'generating' }, { status: 'generating' }, { status: 'queued', ahead: 0 }, { status: 'queued', ahead: 1 }]);

    maker!.finishFor('ann dances', Buffer.from('not really a video'));
    await eventually(async () => expect((await state(people[0]!.cookie)).items[0].job.status).toBe('ready'));
    await eventually(() => expect(maker!.requests).toHaveLength(3));
    expect((await state(people[2]!.cookie)).items[0].job).toEqual({ status: 'generating' });
    expect((await state(people[3]!.cookie)).items[0].job).toEqual({ status: 'queued', ahead: 0 });
  });

  it('lets a player have only one in the works, and cancel it only while it waits', async () => {
    const { t, player, request, state } = await setup({ concurrency: 1 });
    const [ann, bob] = [await player('ann'), await player('bob')];
    await request(ann);
    expect((await request(ann)).status).toBe(409);
    await request(bob);
    const [annJob, bobJob] = [(await state(ann.cookie)).items[0], (await state(bob.cookie)).items[0]];
    expect(bobJob.job).toEqual({ status: 'queued', ahead: 0 });

    expect((await t.call(routes.deleteSuperCelebration, { cookie: ann.cookie, params: { id: annJob.id } })).status).toBe(409);
    expect((await t.call(routes.deleteSuperCelebration, { cookie: ann.cookie, params: { id: bobJob.id } })).status).toBe(403);
    expect((await t.call(routes.deleteSuperCelebration, { cookie: bob.cookie, params: { id: bobJob.id } })).status).toBe(200);
    expect((await state(bob.cookie)).items).toEqual([]);
    // Cancelled, the slot in line is free again.
    expect((await request(bob)).status).toBe(200);
  });

  it('sends Omni at most 4 images: 3 of one character, or 2 each of two', async () => {
    const { t, player, request, maker } = await setup();
    const [ann, bob] = [await player('ann'), await player('bob')];
    // Both have all their reaction faces: any pictures will do for them here.
    for (const p of [ann, bob]) {
      const avatarPath = t.db.select().from(players).where(eq(players.id, p.id)).get()!.avatarPath!;
      const faces = Object.fromEntries(['cheer', 'laugh', 'dance', 'love', 'flex', 'taunt'].map((kind) => [kind, avatarPath]));
      t.db.update(players).set({ reactionFaces: faces }).where(eq(players.id, p.id)).run();
    }
    await request(ann, 'Ann alone', [ann.id]);
    await request(bob, 'Bob and Ann', [bob.id, ann.id]);
    await eventually(() => expect(maker!.requests).toHaveLength(2));
    const sent = (text: string) => maker!.requests.find((r) => r.prompt.includes(text))!;
    expect(sent('Ann alone').references).toHaveLength(3);
    expect(sent('Ann alone').prompt).toContain('Images 1 to 3 all show ANN');
    expect(sent('Bob and Ann').references).toHaveLength(4);
    expect(sent('Bob and Ann').prompt).toContain('Images 1 to 2 all show BOB');
    expect(sent('Bob and Ann').prompt).toContain('Images 3 to 4 all show ANN');
  });

  it('films any one or two characters at the party, whoever asks, in the order picked', async () => {
    const { t, player, request, maker, other, state } = await setup({ concurrency: 1 });
    const ann = await player('ann');
    const bob = await player('bob', { teamId: other.id });
    const cat = await player('cat');
    const blank = await player('dee', { avatar: false });
    // Cat has made her reaction faces: any pictures will do for them here.
    const catRow = t.db.select().from(players).where(eq(players.id, cat.id)).get()!;
    t.db
      .update(players)
      .set({ reactionFaces: { cheer: catRow.avatarPath!, laugh: catRow.avatarPath!, cry: catRow.avatarPath! } })
      .where(eq(players.id, cat.id))
      .run();

    expect((await request(ann, 'Party', [])).status).toBe(400);
    expect((await request(ann, 'Party', [ann.id, ann.id])).status).toBe(400);
    expect((await request(ann, 'Party', [ann.id, bob.id, cat.id])).status).toBe(400);
    expect((await request(ann, 'Party', [ann.id, blank.id])).status).toBe(409);
    // Dee has no character of her own, but can still make a video of two people who do.
    const made = await request(blank, 'Surfing a wave of gravy', [cat.id, bob.id]);
    expect(made.status).toBe(200);
    expect(made.body).toMatchObject({ playerId: blank.id, cast: [cat.id, bob.id] });

    await eventually(() => expect(maker!.requests).toHaveLength(1));
    const [sent] = maker!.requests;
    // Two characters get 2 images each (Omni refuses 6 at once): Cat's avatar and a reaction, then Bob's avatar,
    // since he has no reaction faces. Cat's come first.
    expect(sent!.references).toHaveLength(3);
    expect(sent!.references.every((image) => image.mime === 'image/png')).toBe(true);
    expect(sent!.prompt).toContain('Surfing a wave of gravy');
    expect(sent!.prompt).toContain('Images 1 to 2 all show CAT');
    expect(sent!.prompt).toContain('Image 3 shows BOB.');
    // Each wears a touch of their own team's colour: Cat is on Gravy (red), Bob on Pie (blue).
    expect(sent!.prompt).toContain("CAT's team color is red.");
    expect(sent!.prompt).toContain("BOB's team color is blue.");
    // It belongs to Dee, not to the people in it.
    expect((await state(blank.cookie)).items).toHaveLength(1);
    expect((await state(cat.cookie)).items).toHaveLength(0);
    expect((await t.call(routes.deleteSuperCelebration, { cookie: cat.cookie, params: { id: made.body.id } })).status).toBe(403);
  });

  it('is off when the host turns it off, or when there is no video AI key', async () => {
    const { t, host, player, request, state } = await setup();
    const ann = await player('ann');
    await t.call(routes.updateSettings, { cookie: host, body: { superCelebrations: false } });
    expect((await state(ann.cookie)).enabled).toBe(false);
    expect((await request(ann)).status).toBe(409);

    const off = await setup({ maker: null });
    const bob = await off.player('bob');
    expect((await off.state(bob.cookie)).available).toBe(false);
    expect((await off.request(bob)).status).toBe(409);
  });

  it('keeps the reason when the video AI fails, and says when its filters refused the video', async () => {
    const { player, request, state, maker } = await setup();
    const ann = await player('ann');
    await request(ann, 'Juggling pies');
    await eventually(() => expect(maker!.pending.size).toBe(1));
    maker!.finish('operations/1', new Error('Google is busy right now.'));
    await eventually(async () =>
      expect((await state(ann.cookie)).items[0].job).toEqual({ status: 'failed', error: 'Google is busy right now.', blocked: false }),
    );
    // A failed one is out of the way: the player can try again.
    expect((await request(ann, 'Something the filters refuse')).status).toBe(200);
    await eventually(() => expect(maker!.pending.size).toBe(1));
    maker!.finishFor('Something the filters refuse', new VideoFailure(BLOCKED_MESSAGE, true));
    await eventually(async () => expect((await state(ann.cookie)).items[0].job).toEqual({ status: 'failed', error: BLOCKED_MESSAGE, blocked: true }));
  });

  it('books ready videos on the TV one after another, and the host can skip', async () => {
    const { t, host, player, request, state, maker } = await setup();
    const [ann, bob] = [await player('ann'), await player('bob')];
    await request(ann);
    await request(bob);
    await eventually(() => expect(maker!.pending.size).toBe(2));
    maker!.finish('operations/1', Buffer.from('a'));
    maker!.finish('operations/2', Buffer.from('b'));
    for (const p of [ann, bob]) await eventually(async () => expect((await state(p.cookie)).items[0].job.status).toBe('ready'));
    const [annId, bobId] = [(await state(ann.cookie)).items[0].id, (await state(bob.cookie)).items[0].id];

    expect((await t.call(routes.showSuperCelebration, { cookie: bob.cookie, params: { id: annId } })).status).toBe(403);
    // A video would take the TV over in the middle of a game, so it waits until the game is over.
    const game = (await t.call(routes.createGame, { cookie: host, body: { name: 'Relay', durationSec: 30 } })).body;
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie: host, body });
    await command({ type: 'overview', gameId: game.id });
    const duringRules = await t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } });
    expect(duringRules.status).toBe(409);
    expect(duringRules.body.error).toMatch(/game is on the TV/);
    await command({ type: 'start' });
    const duringGame = await t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } });
    expect(duringGame.status).toBe(409);
    expect(duringGame.body.error).toMatch(/game is on/);
    await command({ type: 'finish' });
    const first = (await t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } })).body.onAir;
    expect((await t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } })).status).toBe(409);
    const both = (await t.call(routes.showSuperCelebration, { cookie: bob.cookie, params: { id: bobId } })).body.onAir;
    expect(both.map((b: any) => b.id)).toEqual([annId, bobId]);
    expect(both[1].startsAt).toBeGreaterThan(first[0].endsAt);
    // Every screen sees the bookings, not only their owners.
    expect((await state(host)).onAir).toHaveLength(2);

    expect((await t.call(routes.skipSuperCelebration, { cookie: ann.cookie })).status).toBe(403);
    vi.useFakeTimers({ now: first[0].startsAt + 100, toFake: ['Date'] });
    try {
      const after = (await t.call(routes.skipSuperCelebration, { cookie: host })).body.onAir;
      expect(after.map((b: any) => b.id)).toEqual([bobId]);
      expect(after[0].startsAt).toBeLessThan(both[1].startsAt);
    } finally {
      vi.useRealTimers();
    }

    await t.call(routes.deleteSuperCelebration, { cookie: bob.cookie, params: { id: bobId } });
    expect((await state(host)).onAir).toEqual([]);
  });

  it('lets the host pause them on the TV and bring them back, while guests keep making videos', async () => {
    const { t, host, player, request, state, maker } = await setup();
    const [ann, bob] = [await player('ann'), await player('bob')];
    await request(ann);
    await eventually(() => expect(maker!.pending.size).toBe(1));
    maker!.finish('operations/1', Buffer.from('a'));
    await eventually(async () => expect((await state(ann.cookie)).items[0].job.status).toBe('ready'));
    const annId = (await state(ann.cookie)).items[0].id;
    const send = () => t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } });
    expect((await send()).body.onAir).toHaveLength(1);

    expect((await t.call(routes.pauseSuperCelebrations, { cookie: ann.cookie, body: { paused: true } })).status).toBe(403);
    const paused = (await t.call(routes.pauseSuperCelebrations, { cookie: host, body: { paused: true } })).body;
    // Pausing takes what plays off the TV, and every screen hears it is paused.
    expect(paused).toMatchObject({ paused: true, onAir: [] });
    expect((await state(ann.cookie)).paused).toBe(true);
    const refused = await send();
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('celebrationsPaused');
    // Making a video is not what fills the room with noise: it still works.
    expect((await request(bob)).status).toBe(200);

    expect((await t.call(routes.pauseSuperCelebrations, { cookie: host, body: { paused: false } })).body.paused).toBe(false);
    expect((await send()).body.onAir).toHaveLength(1);
  });

  it("showing a game's details takes every video off the TV, the one playing included", async () => {
    const { t, host, player, request, state, maker } = await setup();
    const [ann, bob] = [await player('ann'), await player('bob')];
    await request(ann);
    await request(bob);
    await eventually(() => expect(maker!.pending.size).toBe(2));
    maker!.finish('operations/1', Buffer.from('a'));
    maker!.finish('operations/2', Buffer.from('b'));
    for (const p of [ann, bob]) await eventually(async () => expect((await state(p.cookie)).items[0].job.status).toBe('ready'));
    const [annId, bobId] = [(await state(ann.cookie)).items[0].id, (await state(bob.cookie)).items[0].id];
    const first = (await t.call(routes.showSuperCelebration, { cookie: ann.cookie, params: { id: annId } })).body.onAir;
    await t.call(routes.showSuperCelebration, { cookie: bob.cookie, params: { id: bobId } });

    const game = (await t.call(routes.createGame, { cookie: host, body: { name: 'Relay', durationSec: 30 } })).body;
    const command = (body: Record<string, unknown>) => t.call(routes.liveCommand, { cookie: host, body });
    vi.useFakeTimers({ now: first[0].startsAt + 100, toFake: ['Date'] });
    try {
      // People are reading the rules or watching the how-to video: a celebration would talk over it.
      await command({ type: 'overview', gameId: game.id });
      expect((await state(host)).onAir).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
    // The videos themselves are kept, ready to send again after the game.
    expect((await state(ann.cookie)).items[0].job.status).toBe('ready');
  });

  it('picks up after a restart: a job Google accepted is collected, one it never got goes back in line', async () => {
    const { t, player, request, maker } = await setup({ concurrency: 1 });
    const [ann, bob] = [await player('ann'), await player('bob')];
    await request(ann);
    await request(bob);
    await eventually(() => expect(maker!.pending.size).toBe(1));
    const [annRow, bobRow] = t.db
      .select()
      .from(superCelebrations)
      .all()
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    expect(annRow!.operation).toBe('operations/1');
    // As if the server died: Bob's request was taken but never reached Google.
    t.db.update(superCelebrations).set({ status: 'generating' }).where(eq(superCelebrations.id, bobRow!.id)).run();

    const restarted = fakeMaker();
    const quiet = () => {};
    const realtime: Realtime = { changed: quiet, changedEverywhere: quiet, live: quiet, reaction: quiet, closeRoom: quiet, close: async () => {} };
    const uploads = new Uploads(`${t.config.dataDir}/uploads`);
    new SuperCelebrationService({ db: t.db, uploads, realtime, makerFor: () => restarted.maker, concurrency: 1, gameOnTv: () => false }).resume();
    expect(restarted.pending.has('operations/1')).toBe(true);
    expect(restarted.requests).toHaveLength(0);
    expect(t.db.select().from(superCelebrations).where(eq(superCelebrations.id, bobRow!.id)).get()!.status).toBe('queued');
    restarted.finish('operations/1', Buffer.from('done'));
    await eventually(() => expect(restarted.requests).toHaveLength(1));
  });

  it(`keeps up to ${SUPER_CELEBRATIONS_PER_PLAYER_MAX} a player and ${SUPER_CELEBRATIONS_MAX} a room: past that, delete some to make more`, async () => {
    const { t, player, request } = await setup();
    const [ana, ben] = [await player('ana'), await player('ben')];
    // Finished videos straight into the table: making hundreds would only test the fake video AI.
    const made = (who: { id: string }, count: number) => {
      for (let i = 0; i < count; i++)
        t.db
          .insert(superCelebrations)
          .values({ id: randomUUID(), roomId: t.roomId, playerId: who.id, cast: [who.id], prompt: `Video ${i}`, status: 'ready', createdAt: i })
          .run();
    };
    made(ana, SUPER_CELEBRATIONS_PER_PLAYER_MAX);
    expect((await request(ana)).body.code).toBe('celebrationsYoursFull');
    const anas = t.db.select().from(superCelebrations).where(eq(superCelebrations.playerId, ana.id)).get()!;
    expect((await t.call(routes.deleteSuperCelebration, { cookie: ana.cookie, params: { id: anas.id } })).status).toBe(200);
    expect((await request(ana)).status).toBe(200);

    // The room fills up from everyone else's: Ben, with none of his own, still has to wait for deletes.
    const others = Array.from({ length: Math.ceil(SUPER_CELEBRATIONS_MAX / SUPER_CELEBRATIONS_PER_PLAYER_MAX) }, (_, i) => {
      const id = randomUUID();
      t.db
        .insert(players)
        .values({ id, roomId: t.roomId, name: `Fan ${i}`, username: `fan${i}`, pinHash: 'x', role: 'player' })
        .run();
      return { id };
    });
    let left = SUPER_CELEBRATIONS_MAX - SUPER_CELEBRATIONS_PER_PLAYER_MAX;
    for (const fan of others) {
      const count = Math.min(SUPER_CELEBRATIONS_PER_PLAYER_MAX, left);
      made(fan, count);
      left -= count;
    }
    expect((await request(ben)).body.code).toBe('celebrationsFull');
  });
});
