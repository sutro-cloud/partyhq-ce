import { routes } from '@playgiving/shared';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startTestApp, type TestApp } from '../test-helpers.ts';
import { dominantHues, midHue, paletteFromHues } from './palette.ts';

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

describe('/api/theme', () => {
  const apps: TestApp[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((a) => a.stop()));
  });

  it('starts on Thanksgiving, refuses custom until one exists, and switches to a generated one', async () => {
    const drawLogo = vi.fn(async () => ({ bytes: await fakeLogo(), mime: 'image/png' }));
    const t = await startTestApp({ drawLogo });
    apps.push(t);
    const cookie = t.hostCookie();

    expect((await t.call(routes.getTheme, { cookie })).body).toMatchObject({ active: 'thanksgiving', custom: { status: 'idle', palette: null, logoUrl: null }, title: 'The Hunger Games' });
    await t.call(routes.updateSettings, { cookie, body: { eventTitle: 'Turkey Bowl 2026' } });
    expect((await t.call(routes.getTheme, { cookie })).body.title).toBe('Turkey Bowl 2026');
    expect((await t.call(routes.getTheme)).body).toMatchObject({ active: 'thanksgiving', title: 'The Hunger Games' });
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
    expect(failed).toMatchObject({ active: 'thanksgiving', custom: { status: 'failed', error: 'content policy', palette: null } });
  });

  it('says how to turn custom themes on when no AI is set up', async () => {
    const t = await startTestApp();
    apps.push(t);
    const res = await t.call(routes.generateTheme, { cookie: t.hostCookie(), body: { prompt: 'Pirates' } });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/OPENAI_API_KEY/);
  });
});
