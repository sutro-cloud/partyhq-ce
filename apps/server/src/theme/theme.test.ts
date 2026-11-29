import { midHue, routes } from '@playgiving/shared';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../app.ts';
import { noAi, startTestApp, type TestApp } from '../test-helpers.ts';
import { dominantHues, paletteFromHues } from './palette.ts';

/** A stand-in AI logo: a red blob with a green leaf and a dark outline, on a flat white background. */
const fakeLogo = () =>
  sharp(
    Buffer.from(
      '<svg width="600" height="600"><rect width="600" height="600" fill="#ffffff"/><circle cx="300" cy="330" r="200" fill="#d62828" stroke="#1a1a1a" stroke-width="14"/><ellipse cx="300" cy="120" rx="90" ry="40" fill="#2a9d3f" stroke="#1a1a1a" stroke-width="10"/></svg>',
    ),
  )
    .png()
    .toBuffer();

const rgbaOf = async (png: Buffer) => sharp(png).resize(96, 96).ensureAlpha().raw().toBuffer();
const hueOf = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

describe('theme palette', () => {
  it("takes the logo's strongest hue for the main colour and a distinct one for the highlight", async () => {
    const [main, second] = dominantHues(await rgbaOf(await fakeLogo()));
    expect(Math.min(main!, 360 - main!)).toBeLessThan(15);
    expect(second).toBeGreaterThan(110);
    expect(second).toBeLessThan(150);
  });

  it('blends sky hues the short way round the colour wheel', () => {
    expect(midHue(25, 345)).toBeCloseTo(5);
    expect(midHue(345, 25)).toBeCloseTo(5);
    expect(midHue(100, 140)).toBeCloseTo(120);
    expect(Math.abs(hueOf(paletteFromHues([25, 345, 80]).sky[2]) - 5)).toBeLessThan(6);
  });

  it('builds a full scheme even from a one-colour logo', async () => {
    const grey = await sharp({ create: { width: 64, height: 64, channels: 4, background: '#3366ff' } })
      .raw()
      .toBuffer();
    const palette = paletteFromHues(dominantHues(grey));
    expect(palette.sky).toHaveLength(4);
    expect(new Set([palette.primary, palette.highlight, palette.pop]).size).toBe(3);
    expect(Math.abs(hueOf(palette.primary) - 225)).toBeLessThan(15);
  });
});

/** Waits for the custom theme being drawn to finish, and returns the theme then. */
const drawn = (t: TestApp, cookie: string) =>
  vi.waitFor(async () => {
    const state = (await t.call(routes.getTheme, { cookie })).body;
    if (state.custom.status === 'generating') throw new Error('still drawing');
    return state;
  });

describe('/api/theme', () => {
  const apps: TestApp[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((a) => a.stop()));
  });

  it('starts on Party, refuses custom until one exists, and switches to a generated one', async () => {
    const drawLogo = vi.fn(async () => ({ bytes: await fakeLogo(), mime: 'image/png' }));
    const t = await startTestApp({ drawLogo });
    apps.push(t);
    const cookie = t.hostCookie();

    expect((await t.call(routes.getTheme, { cookie })).body).toMatchObject({
      active: 'party',
      custom: { status: 'idle', palette: null, overrides: {}, logoUrl: null },
      title: 'PartyHQ',
    });
    await t.call(routes.updateSettings, { cookie, body: { eventTitle: 'Turkey Bowl 2026' } });
    expect((await t.call(routes.getTheme, { cookie })).body.title).toBe('Turkey Bowl 2026');
    expect((await t.call(routes.getTheme)).body).toMatchObject({ active: 'party', title: 'PartyHQ' });
    expect((await t.call(routes.setTheme, { cookie, body: { active: 'custom' } })).status).toBe(409);
    expect((await t.call(routes.setTheme, { cookie, body: { active: 'xmas' } })).body.active).toBe('xmas');

    const started = await t.call(routes.generateTheme, { cookie, body: { prompt: 'Spooky Halloween monster mash' } });
    expect(started.body).toMatchObject({ status: 'generating', prompt: 'Spooky Halloween monster mash' });
    const done = await vi.waitFor(async () => {
      const state = (await t.call(routes.getTheme, { cookie })).body;
      if (state.custom.status === 'generating') throw new Error('still drawing');
      return state;
    });
    expect(drawLogo).toHaveBeenCalledWith('Spooky Halloween monster mash');
    expect(done.active).toBe('custom');
    expect(done.custom).toMatchObject({ status: 'idle', error: null });
    expect(Math.min(hueOf(done.custom.palette!.primary), 360 - hueOf(done.custom.palette!.primary))).toBeLessThan(15);

    const logo = await t.app.inject({ method: 'GET', url: done.custom.logoUrl! });
    expect(logo.headers['content-type']).toBe('image/webp');
    const { data, info } = await sharp(logo.rawPayload).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(data[3]).toBe(0); // the flat white background is gone
    expect(info.width).toBeLessThan(512); // and its empty margins trimmed
  });

  it('keeps a built-in theme the host picked, across a restart', async () => {
    const t = await startTestApp();
    apps.push(t);
    const cookie = t.hostCookie();
    expect((await t.call(routes.setTheme, { cookie, body: { active: 'thanksgiving' } })).body.active).toBe('thanksgiving');

    const restarted = await buildApp({ config: t.config, db: t.db, makeAi: noAi, webDist: null, logger: false });
    const read = await restarted.inject({ method: 'GET', url: routes.getTheme.path, headers: { cookie } });
    await restarted.close();
    expect(JSON.parse(read.body)).toMatchObject({ active: 'thanksgiving' });
  });

  it('clears a custom theme: its logo is deleted and the room goes back to Party', async () => {
    const t = await startTestApp({ drawLogo: async () => ({ bytes: await fakeLogo(), mime: 'image/png' }) });
    apps.push(t);
    const cookie = t.hostCookie();
    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Robots' } });
    const drawn = await vi.waitFor(async () => {
      const state = (await t.call(routes.getTheme, { cookie })).body;
      if (state.active !== 'custom') throw new Error('still drawing');
      return state;
    });
    expect((await t.app.inject({ method: 'GET', url: drawn.custom.logoUrl! })).statusCode).toBe(200);

    await t.call(routes.setCustomThemeColors, { cookie, body: { primary: '#ff0000' } });

    const cleared = (await t.call(routes.clearCustomTheme, { cookie })).body;
    expect(cleared).toMatchObject({ active: 'party', custom: { prompt: '', status: 'idle', palette: null, overrides: {}, logoUrl: null } });
    expect((await t.app.inject({ method: 'GET', url: drawn.custom.logoUrl! })).statusCode).toBe(404);
    expect((await t.call(routes.clearCustomTheme)).status).toBe(401);
  });

  it("gives the home screen the room's name and the theme's icons, drawing a custom theme's from its logo", async () => {
    const t = await startTestApp({ drawLogo: async () => ({ bytes: await fakeLogo(), mime: 'image/png' }) });
    apps.push(t);
    const cookie = t.hostCookie();
    const signedOut = (await t.call(routes.getAppManifest)).body;
    expect(signedOut).toMatchObject({
      id: '/',
      name: 'PartyHQ',
      icons: [
        { src: '/icons/party-hq-512.png', purpose: 'any' },
        { src: '/icons/party-hq-maskable-512.png', purpose: 'maskable' },
      ],
    });

    await t.call(routes.updateSettings, { cookie, body: { eventTitle: 'Turkey Bowl' } });
    await t.call(routes.setTheme, { cookie, body: { active: 'xmas' } });
    const xmas = (await t.call(routes.getAppManifest, { cookie })).body;
    expect(xmas).toMatchObject({ id: `/?room=${t.roomId}`, name: 'Turkey Bowl', theme_color: '#0c2442' });
    expect(xmas.icons.map((icon: { src: string }) => icon.src)).toEqual(['/icons/xmas-512.png', '/icons/xmas-maskable-512.png']);

    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Robots' } });
    const theme = await vi.waitFor(async () => {
      const state = (await t.call(routes.getTheme, { cookie })).body;
      if (state.active !== 'custom') throw new Error('still drawing');
      return state;
    });
    const custom = (await t.call(routes.getAppManifest, { cookie })).body;
    expect(custom.theme_color).toBe(theme.custom.palette!.sky[0]);
    for (const [src, px] of [
      [custom.icons[0]!.src, 512],
      [custom.icons[1]!.src, 512],
      [theme.custom.logoUrl!.replace('/uploads/', '/uploads/icon/touch/'), 180],
    ] as const) {
      const icon = await t.app.inject({ method: 'GET', url: src });
      expect(icon.headers['content-type']).toBe('image/png');
      const { data, info } = await sharp(icon.rawPayload).raw().toBuffer({ resolveWithObject: true });
      // Square and opaque: a phone shows a transparent corner as black.
      expect([info.width, info.height, info.channels]).toEqual([px, px, 3]);
      expect(data.subarray(0, 3)).not.toEqual(Buffer.from([0, 0, 0]));
    }
    expect((await t.app.inject({ method: 'GET', url: '/uploads/icon/touch/avatar/x.webp' })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url: theme.custom.logoUrl!.replace('/uploads/', '/uploads/icon/huge/') })).statusCode).toBe(404);
  });

  it("lays the host's colours over a custom theme, keeps them across a restart, and resets them to the drawn ones", async () => {
    const t = await startTestApp({ drawLogo: async () => ({ bytes: await fakeLogo(), mime: 'image/png' }) });
    apps.push(t);
    const cookie = t.hostCookie();
    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Robots' } });
    const generated = (await drawn(t, cookie)).custom.palette!;

    const edited = await t.call(routes.setCustomThemeColors, { cookie, body: { skyTop: '#000080', primary: '#00aa55' } });
    expect(edited.status).toBe(200);
    const palette = edited.body.custom.palette;
    expect(edited.body.custom.overrides).toEqual({ skyTop: '#000080', primary: '#00aa55' });
    expect(palette).toMatchObject({ primary: '#00aa55', highlight: generated.highlight, panel: generated.panel });
    expect(palette.primaryDeep).not.toBe(generated.primaryDeep);
    expect([palette.sky[0], palette.sky[3]]).toEqual(['#000080', generated.sky[3]]);
    expect(palette.sky[1]).not.toBe(generated.sky[1]);

    const restarted = await buildApp({ config: t.config, db: t.db, makeAi: noAi, webDist: null, logger: false });
    const reread = JSON.parse((await restarted.inject({ method: 'GET', url: routes.getTheme.path, headers: { cookie } })).body);
    await restarted.close();
    expect(reread.custom).toMatchObject({ palette, overrides: { skyTop: '#000080', primary: '#00aa55' } });

    const reset = (await t.call(routes.resetCustomThemeColors, { cookie })).body;
    expect(reset.custom).toMatchObject({ palette: generated, overrides: {} });
  });

  it("drops the host's colours when a new custom theme is drawn: they belong to the old picture", async () => {
    const t = await startTestApp({ drawLogo: async () => ({ bytes: await fakeLogo(), mime: 'image/png' }) });
    apps.push(t);
    const cookie = t.hostCookie();
    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Robots' } });
    const generated = (await drawn(t, cookie)).custom.palette!;
    await t.call(routes.setCustomThemeColors, { cookie, body: { highlight: '#123456' } });

    await t.call(routes.generateTheme, { cookie, body: { prompt: 'More robots' } });
    const redrawn = await drawn(t, cookie);
    expect(redrawn.custom).toMatchObject({ prompt: 'More robots', overrides: {}, palette: generated });
  });

  it("draws a custom theme's home screen icons on the host's sky", async () => {
    const t = await startTestApp({ drawLogo: async () => ({ bytes: await fakeLogo(), mime: 'image/png' }) });
    apps.push(t);
    const cookie = t.hostCookie();
    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Robots' } });
    await drawn(t, cookie);
    const topLeft = async (src: string) => {
      const icon = await t.app.inject({ method: 'GET', url: src });
      return [...(await sharp(icon.rawPayload).raw().toBuffer()).subarray(0, 3)];
    };
    const before = (await t.call(routes.getAppManifest, { cookie })).body.icons[0].src as string;

    const { sky } = (await t.call(routes.setCustomThemeColors, { cookie, body: { skyTop: '#000000', skyBottom: '#000000' } })).body.custom.palette;
    const after = (await t.call(routes.getAppManifest, { cookie })).body.icons[0].src as string;
    expect(after).not.toBe(before);
    expect(sky).toEqual(['#000000', '#000000', '#000000', '#000000']);
    expect(await topLeft(after)).toEqual([0, 0, 0]);
    // The sky comes from the room, so an old address cannot keep the old colours, nor a made-up one choose its own.
    expect(await topLeft(before)).toEqual([0, 0, 0]);
  });

  it('refuses colours before a custom theme exists, colours it does not know, and players', async () => {
    const t = await startTestApp();
    apps.push(t);
    const cookie = t.hostCookie();
    expect((await t.call(routes.setCustomThemeColors, { cookie, body: { primary: '#ff0000' } })).status).toBe(409);
    expect((await t.call(routes.setCustomThemeColors, { cookie, body: { fresh: '#ff0000' } })).status).toBe(400);
    expect((await t.call(routes.setCustomThemeColors, { cookie, body: { primary: 'tomato' } })).status).toBe(400);
    await t.call(routes.createPlayer, { cookie, body: { name: 'Gaby', username: 'gaby', pin: '1234' } });
    const player = t.cookieFor('gaby');
    expect((await t.call(routes.setCustomThemeColors, { cookie: player, body: {} })).status).toBe(403);
    expect((await t.call(routes.resetCustomThemeColors, { cookie: player })).status).toBe(403);
  });

  it('keeps players out, and reports a failed drawing', async () => {
    const t = await startTestApp({ drawLogo: async () => Promise.reject(new Error('content policy')) });
    apps.push(t);
    const cookie = t.hostCookie();
    await t.call(routes.createPlayer, { cookie, body: { name: 'Gaby', username: 'gaby', pin: '1234' } });
    const player = String((await t.call(routes.login, { body: { room: 'rc2026', username: 'gaby', pin: '1234' } })).headers['set-cookie']).split(';')[0]!;
    expect((await t.call(routes.setTheme, { cookie: player, body: { active: 'xmas' } })).status).toBe(403);
    expect((await t.call(routes.generateTheme, { cookie: player, body: { prompt: 'Pirates' } })).status).toBe(403);

    await t.call(routes.generateTheme, { cookie, body: { prompt: 'Pirates' } });
    const failed = await vi.waitFor(async () => {
      const state = (await t.call(routes.getTheme, { cookie })).body;
      if (state.custom.status === 'generating') throw new Error('still drawing');
      return state;
    });
    expect(failed).toMatchObject({ active: 'party', custom: { status: 'failed', error: 'content policy', palette: null } });
  });

  it('says how to turn custom themes on when no AI is set up', async () => {
    const t = await startTestApp();
    apps.push(t);
    const res = await t.call(routes.generateTheme, { cookie: t.hostCookie(), body: { prompt: 'Pirates' } });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/OpenAI key in the admin portal/);
  });
});
