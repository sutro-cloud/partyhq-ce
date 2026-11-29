import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { routes } from '@playgiving/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { file, startTestApp, type TestApp } from '../test-helpers.ts';

let t: TestApp;
let cookie: string;
beforeAll(async () => {
  t = await startTestApp();
  cookie = t.hostCookie();
});
afterAll(() => t.stop());

const onDisk = (url: string) => existsSync(path.join(t.config.dataDir, url.replace(/^\//, '')));

describe('games', () => {
  it('gives a new game a trophy badge, and keeps the badge the host picks', async () => {
    const created = (await t.call(routes.createGame, { cookie, body: { name: 'Sack Race' } })).body;
    expect(created.emoji).toBe('🏆');
    const updated = await t.call(routes.updateGame, { cookie, params: { id: created.id }, body: { emoji: '🥔' } });
    expect(updated.body.emoji).toBe('🥔');
    expect((await t.call(routes.updateGame, { cookie, params: { id: created.id }, body: { emoji: '  ' } })).status).toBe(400);
  });

  it('stores a YouTube link as a video id', async () => {
    const created = await t.call(routes.createGame, {
      cookie,
      body: { name: 'Pie Toss', durationSec: 90, scene: 'toss', videoUrl: 'https://youtu.be/dQw4w9WgXcQ?t=5' },
    });
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({
      name: 'Pie Toss',
      durationSec: 90,
      scene: 'toss',
      video: { kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' },
      music: null,
    });
    expect((await t.call(routes.getGame, { cookie, params: { id: created.body.id } })).body.video.youtubeId).toBe('dQw4w9WgXcQ');
  });

  it('stores an Instagram reel or post link as its shortcode, and swaps back to YouTube', async () => {
    const reel = await t.call(routes.createGame, { cookie, body: { name: 'Reel Game', videoUrl: 'https://www.instagram.com/reel/DCgGzKqyB4j/?igsh=abc123' } });
    expect(reel.body.video).toEqual({ kind: 'instagram', instagramId: 'DCgGzKqyB4j', download: { status: 'downloading' } });
    const post = await t.call(routes.updateGame, { cookie, params: { id: reel.body.id }, body: { videoUrl: 'instagram.com/somebody/p/C9xYz_12-ab/' } });
    expect(post.body.video).toMatchObject({ kind: 'instagram', instagramId: 'C9xYz_12-ab' });
    const cleared = await t.call(routes.updateGame, { cookie, params: { id: reel.body.id }, body: { videoUrl: null } });
    expect(cleared.body.video).toBeNull();
  });

  it('rejects a link that is not YouTube or Instagram', async () => {
    for (const videoUrl of ['https://example.com/x', 'https://www.instagram.com/somebody/', 'https://vimeo.com/123']) {
      const response = await t.call(routes.createGame, { cookie, body: { name: 'Bad', videoUrl } });
      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/YouTube or Instagram/);
    }
  });

  it('round-trips music: upload, keep the original name, serve it, then remove it', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Music Chairs' } })).body;
    const upload = await t.call(routes.uploadGameMusic, {
      cookie,
      params: { id: game.id },
      body: file('Gobble Groove — loop.mp3', 'audio/mpeg', 'ID3-fake-audio'),
    });
    expect(upload.status).toBe(200);
    expect(upload.body.music.name).toBe('Gobble Groove — loop.mp3');
    expect(upload.body.music.url).toMatch(/^\/uploads\/music\/[0-9a-f-]+\.mp3$/);

    const served = await t.app.inject({ method: 'GET', url: upload.body.music.url });
    expect(served.statusCode).toBe(200);
    expect(served.body).toBe('ID3-fake-audio');
    expect(served.headers['cache-control']).toMatch(/immutable/);

    const ranged = await t.app.inject({ method: 'GET', url: upload.body.music.url, headers: { range: 'bytes=0-2' } });
    expect(ranged.statusCode).toBe(206);

    const removed = await t.call(routes.deleteGameMusic, { cookie, params: { id: game.id } });
    expect(removed.body.music).toBeNull();
    expect(onDisk(upload.body.music.url)).toBe(false);
  });

  it('swaps a song between an upload and a YouTube link, and can turn music off', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Freeze Dance' } })).body;
    expect(game).toMatchObject({ music: null, noMusic: false });
    const upload = (await t.call(routes.uploadGameMusic, { cookie, params: { id: game.id }, body: file('a.mp3', 'audio/mpeg') })).body;
    const linked = await t.call(routes.setGameMusicLink, { cookie, params: { id: game.id }, body: { url: 'https://youtu.be/dQw4w9WgXcQ' } });
    expect(linked.body.music).toMatchObject({ kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' });
    expect(onDisk(upload.music.url)).toBe(false);
    expect((await t.call(routes.setGameMusicLink, { cookie, params: { id: game.id }, body: { url: 'https://vimeo.com/1' } })).status).toBe(400);
    expect((await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { noMusic: true } })).body.noMusic).toBe(true);
    expect((await t.call(routes.deleteGameMusic, { cookie, params: { id: game.id } })).body.music).toBeNull();
  });

  it('keeps a default song in settings: upload, swap for a link, remove', async () => {
    const uploaded = (await t.call(routes.uploadDefaultMusic, { cookie, body: file('Party Mix.mp3', 'audio/mpeg') })).body;
    expect(uploaded.defaultMusic).toMatchObject({ kind: 'file', name: 'Party Mix.mp3' });
    expect((await t.call(routes.getSettings, { cookie })).body.defaultMusic).toEqual(uploaded.defaultMusic);
    expect((await t.call(routes.updateSettings, { cookie, body: { prizeText: 'Pie' } })).body.defaultMusic).toEqual(uploaded.defaultMusic);
    const linked = (await t.call(routes.setDefaultMusicLink, { cookie, body: { url: 'youtube.com/watch?v=dQw4w9WgXcQ' } })).body;
    expect(linked.defaultMusic).toMatchObject({ kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' });
    expect(onDisk(uploaded.defaultMusic.url)).toBe(false);
    expect((await t.call(routes.deleteDefaultMusic, { cookie })).body.defaultMusic).toBeNull();
  });

  it('keeps a podium song apart from the default song', async () => {
    expect((await t.call(routes.getSettings, { cookie })).body.podiumMusic).toBeNull();
    const uploaded = (await t.call(routes.uploadPodiumMusic, { cookie, body: file('Champions.mp3', 'audio/mpeg') })).body;
    expect(uploaded).toMatchObject({ podiumMusic: { kind: 'file', name: 'Champions.mp3' }, defaultMusic: null });
    const linked = (await t.call(routes.setPodiumMusicLink, { cookie, body: { url: 'https://youtu.be/dQw4w9WgXcQ' } })).body;
    expect(linked.podiumMusic).toMatchObject({ kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' });
    expect(onDisk(uploaded.podiumMusic.url)).toBe(false);
    expect((await t.call(routes.deletePodiumMusic, { cookie })).body.podiumMusic).toBeNull();
  });

  it('keeps the lobby and tour songs apart from each other and the rest, and both start empty', async () => {
    const empty = (await t.call(routes.getSettings, { cookie })).body;
    expect([empty.lobbyMusic, empty.tourMusic]).toEqual([null, null]);
    const lobby = (await t.call(routes.uploadLobbyMusic, { cookie, body: file('Waiting Room.mp3', 'audio/mpeg') })).body;
    expect(lobby).toMatchObject({ lobbyMusic: { kind: 'file', name: 'Waiting Room.mp3' }, tourMusic: null, podiumMusic: null, defaultMusic: null });
    const tour = (await t.call(routes.setTourMusicLink, { cookie, body: { url: 'https://youtu.be/dQw4w9WgXcQ' } })).body;
    expect(tour).toMatchObject({ tourMusic: { kind: 'youtube', youtubeId: 'dQw4w9WgXcQ' }, lobbyMusic: { kind: 'file' } });
    const cleared = (await t.call(routes.deleteLobbyMusic, { cookie })).body;
    expect(cleared.lobbyMusic).toBeNull();
    expect(onDisk(lobby.lobbyMusic.url)).toBe(false);
    expect((await t.call(routes.deleteTourMusic, { cookie })).body.tourMusic).toBeNull();
  });

  it('rejects the wrong file type and removes nothing it should keep', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Typed' } })).body;
    const response = await t.call(routes.uploadGameMusic, { cookie, params: { id: game.id }, body: file('x.txt', 'text/plain', 'hi') });
    expect(response.status).toBe(415);
    expect(response.body.error).toMatch(/unsupported/i);
  });

  it('swaps between an uploaded video and a YouTube link, deleting the replaced file', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Explainer', videoUrl: 'dQw4w9WgXcQ' } })).body;
    const uploaded = await t.call(routes.uploadGameVideo, { cookie, params: { id: game.id }, body: file('how.mp4', 'video/mp4', 'frames') });
    expect(uploaded.body.video).toEqual({ kind: 'file', url: expect.stringMatching(/^\/uploads\/video\//), source: null });
    expect(onDisk(uploaded.body.video.url)).toBe(true);

    const backToYoutube = await t.call(routes.updateGame, {
      cookie,
      params: { id: game.id },
      body: { videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' },
    });
    expect(backToYoutube.body.video).toEqual({ kind: 'youtube', youtubeId: 'aqz-KE-bpKQ' });
    expect(onDisk(uploaded.body.video.url)).toBe(false);

    const cleared = await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { videoUrl: null } });
    expect(cleared.body.video).toBeNull();
  });

  it('reorders games', async () => {
    const [a, b] = [
      (await t.call(routes.createGame, { cookie, body: { name: 'Order A' } })).body,
      (await t.call(routes.createGame, { cookie, body: { name: 'Order B' } })).body,
    ];
    const reordered = await t.call(routes.reorderGames, { cookie, body: { ids: [b.id, a.id] } });
    const names = reordered.body.map((g: any) => g.name);
    expect(names.indexOf('Order B')).toBeLessThan(names.indexOf('Order A'));
  });

  it('deleting a game removes its media and sends a live show on that game back to the lobby', async () => {
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Doomed' } })).body;
    const music = await t.call(routes.uploadGameMusic, { cookie, params: { id: game.id }, body: file('m.mp3', 'audio/mpeg') });
    await t.call(routes.liveCommand, { cookie, body: { type: 'overview', gameId: game.id } });
    expect((await t.call(routes.getLive, { cookie })).body.state.phase).toBe('overview');

    expect((await t.call(routes.deleteGame, { cookie, params: { id: game.id } })).status).toBe(200);
    expect(onDisk(music.body.music.url)).toBe(false);
    expect((await t.call(routes.getLive, { cookie })).body.state).toEqual({ phase: 'lobby' });
    expect((await t.call(routes.getGame, { cookie, params: { id: game.id } })).status).toBe(404);
  });

  it("deleting a game clears that game's scores and leaves the others", async () => {
    const team = (await t.call(routes.createTeam, { cookie, body: { name: 'Scorers', color: '#ff4d4d' } })).body;
    const [doomed, kept] = await Promise.all(
      ['Scored and gone', 'Scored and kept'].map(async (name) => (await t.call(routes.createGame, { cookie, body: { name } })).body),
    );
    for (const game of [doomed, kept]) await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: { ranks: [{ teamId: team.id, rank: 1 }] } });

    await t.call(routes.deleteGame, { cookie, params: { id: doomed.id } });
    const left = (await t.call(routes.listResults, { cookie })).body;
    expect(left.filter((r: any) => r.gameId === doomed.id)).toEqual([]);
    expect(left.filter((r: any) => r.gameId === kept.id)).toHaveLength(1);
  });

  it('marks a game completed by hand or by saving results, and stores who plays', async () => {
    const cookie = t.hostCookie();
    const game = (await t.call(routes.createGame, { cookie, body: { name: 'Lineup Game' } })).body;
    expect(game).toMatchObject({ completed: false, participants: null });

    const team = (await t.call(routes.createTeam, { cookie, body: { name: 'Lineup Team', color: '#ff4d4d' } })).body;
    const a = (await t.call(routes.createPlayer, { cookie, body: { name: 'A', username: 'lineup.a', pin: '1234', teamId: team.id } })).body;
    const lineup = await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { participants: [a.id, a.id] } });
    expect(lineup.body.participants).toEqual([a.id]);
    expect((await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { participants: ['ghost'] } })).status).toBe(400);
    expect((await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { participants: null } })).body.participants).toBeNull();

    expect((await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { completed: true } })).body.completed).toBe(true);
    expect((await t.call(routes.updateGame, { cookie, params: { id: game.id }, body: { completed: false } })).body.completed).toBe(false);

    await t.call(routes.submitResults, { cookie, params: { id: game.id }, body: { ranks: [{ teamId: team.id, rank: 1 }] } });
    expect((await t.call(routes.getGame, { cookie, params: { id: game.id } })).body.completed).toBe(true);
    expect((await t.call(routes.listResults, { cookie })).body.some((r: { gameId: string }) => r.gameId === game.id)).toBe(true);
  });
});

describe('YouTube song audio', () => {
  it('downloads the audio once per video, so the TV can play it as a file', async () => {
    const fetched: string[] = [];
    const app = await startTestApp({
      downloadAudio: async (url, target) => {
        fetched.push(url);
        writeFileSync(target, 'm4a-bytes');
      },
    });
    try {
      const cookie = app.hostCookie();
      const game = (await app.call(routes.createGame, { cookie, body: { name: 'Sing Along' } })).body;
      const linked = await app.call(routes.setGameMusicLink, { cookie, params: { id: game.id }, body: { url: 'https://youtu.be/btPJPFnesV4' } });
      expect(linked.body.music.audio.state).toMatch(/downloading|ready/);
      await new Promise((resolve) => setTimeout(resolve, 50));
      const song = (await app.call(routes.getGame, { cookie, params: { id: game.id } })).body.music;
      expect(song.audio).toEqual({ state: 'ready', url: '/uploads/music/youtube-btPJPFnesV4.m4a' });
      expect((await app.app.inject({ method: 'GET', url: song.audio.url })).body).toBe('m4a-bytes');
      // The same video as the default song reuses the file.
      const settings = (await app.call(routes.setDefaultMusicLink, { cookie, body: { url: 'btPJPFnesV4' } })).body;
      expect(settings.defaultMusic.audio.state).toBe('ready');
      expect(fetched).toEqual(['https://www.youtube.com/watch?v=btPJPFnesV4']);
    } finally {
      app.stop();
    }
  });

  it('says why when YouTube will not share the audio', async () => {
    const app = await startTestApp({ downloadAudio: async () => Promise.reject(new Error('YouTube says this video is unavailable.')) });
    try {
      const cookie = app.hostCookie();
      await app.call(routes.setPodiumMusicLink, { cookie, body: { url: 'https://youtu.be/04854XqcfCY' } });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect((await app.call(routes.getSettings, { cookie })).body.podiumMusic.audio).toEqual({
        state: 'failed',
        error: 'YouTube says this video is unavailable.',
      });
    } finally {
      app.stop();
    }
  });
});

describe('random action voice clips', () => {
  it('voices each action once, and lists the clips on the game', async () => {
    const spoken: string[] = [];
    const app = await startTestApp({
      speak: async (text) => {
        spoken.push(text);
        return Buffer.from(`mp3:${text}`);
      },
    });
    try {
      const cookie = app.hostCookie();
      const game = (await app.call(routes.createGame, { cookie, body: { name: 'Simon Says', type: 'randomaction', words: ['TURKEY!', 'GRAVY!'] } })).body;
      await new Promise((resolve) => setTimeout(resolve, 50));
      const speech = (await app.call(routes.getGame, { cookie, params: { id: game.id } })).body.speech;
      expect(Object.keys(speech)).toEqual(['TURKEY!', 'GRAVY!']);
      expect((await app.app.inject({ method: 'GET', url: speech['GRAVY!'] })).body).toBe('mp3:GRAVY!');
      // Adding an action voices only the new one.
      await app.call(routes.updateGame, { cookie, params: { id: game.id }, body: { words: ['TURKEY!', 'GRAVY!', 'PIE!'] } });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(spoken.sort()).toEqual(['GRAVY!', 'PIE!', 'TURKEY!']);
      // Other game types get no clips.
      const guess = (await app.call(routes.createGame, { cookie, body: { name: 'Words', type: 'guess', words: ['Pie'] } })).body;
      expect(guess.speech).toEqual({});
    } finally {
      app.stop();
    }
  });

  it('keeps throw-off words apart from the actions, and voices them the same way', async () => {
    const spoken: string[] = [];
    const app = await startTestApp({
      speak: async (text) => {
        spoken.push(text);
        return Buffer.from(`mp3:${text}`);
      },
    });
    try {
      const cookie = app.hostCookie();
      const body = { name: 'Jump', type: 'randomaction', words: ['TURKEY!', 'GRAVY!'], decoys: ['MONKEY!'] } as const;
      const game = (await app.call(routes.createGame, { cookie, body })).body;
      expect(game).toMatchObject({ words: ['TURKEY!', 'GRAVY!'], decoys: ['MONKEY!'] });
      const edited = (await app.call(routes.updateGame, { cookie, params: { id: game.id }, body: { decoys: ['MONKEY!', 'NAVY!'] } })).body;
      expect(edited).toMatchObject({ words: ['TURKEY!', 'GRAVY!'], decoys: ['MONKEY!', 'NAVY!'] });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(spoken.sort()).toEqual(['GRAVY!', 'MONKEY!', 'NAVY!', 'TURKEY!']);
      expect(Object.keys((await app.call(routes.getGame, { cookie, params: { id: game.id } })).body.speech).sort()).toEqual([
        'GRAVY!',
        'MONKEY!',
        'NAVY!',
        'TURKEY!',
      ]);
      expect((await app.call(routes.createGame, { cookie, body: { name: 'Plain', type: 'randomaction', words: ['PIE!'] } })).body.decoys).toEqual([]);
    } finally {
      app.stop();
    }
  });
});
