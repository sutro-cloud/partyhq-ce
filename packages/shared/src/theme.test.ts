import { describe, expect, it } from 'vitest';
import { blendColors, deepShade, hslHex } from './color.ts';
import { homeScreenLook, ThemeColorOverrides, type ThemePalette, type ThemeState, withColorOverrides } from './theme.ts';

const DRAWN: ThemePalette = {
  sky: ['#1f3d7a', '#2f5fc4', '#7a8fe0', '#d9e4fb'],
  primary: '#3f6ff0',
  primaryDeep: '#1747c9',
  highlight: '#f5c542',
  pop: '#e0457b',
  fresh: '#22a05b',
  panel: '#37b6e9',
  panelDeep: '#1c86cf',
  confetti: ['#3f6ff0', '#f5c542', '#e0457b', '#22a05b', '#37b6e9'],
};

const themeWith = (palette: ThemePalette): ThemeState => ({
  active: 'custom',
  custom: { prompt: 'Robots', status: 'idle', error: null, palette, overrides: {}, logoUrl: '/uploads/theme/abc.webp' },
  title: 'Robot Rave',
});

describe('withColorOverrides', () => {
  it('leaves the palette as it was when the host changed nothing', () => {
    expect(withColorOverrides(DRAWN, {})).toBe(DRAWN);
  });

  it('takes the host’s accent and darkens its deep shade to match, keeping every other colour', () => {
    const palette = withColorOverrides(DRAWN, { primary: '#ff0000' });
    expect(palette.primary).toBe('#ff0000');
    expect(palette.primaryDeep).toBe(deepShade('#ff0000'));
    expect(palette.primaryDeep).not.toBe(DRAWN.primaryDeep);
    expect(palette).toMatchObject({ sky: DRAWN.sky, highlight: DRAWN.highlight, panel: DRAWN.panel, panelDeep: DRAWN.panelDeep, fresh: DRAWN.fresh });
    expect(palette.confetti).toEqual(['#ff0000', DRAWN.highlight, DRAWN.pop, DRAWN.fresh, DRAWN.panel]);
  });

  it('blends the sky’s middle stops between a changed top and the drawn bottom', () => {
    const palette = withColorOverrides(DRAWN, { skyTop: '#000080' });
    expect(palette.sky).toEqual(['#000080', blendColors('#000080', DRAWN.sky[3], 1 / 3), blendColors('#000080', DRAWN.sky[3], 2 / 3), DRAWN.sky[3]]);
    expect(withColorOverrides(DRAWN, { skyTop: '#000080', skyBottom: '#ffd700' }).sky[3]).toBe('#ffd700');
  });

  it('refuses colours it does not know and colours that are not hex', () => {
    expect(ThemeColorOverrides.safeParse({ fresh: '#ffffff' }).success).toBe(false);
    expect(ThemeColorOverrides.safeParse({ primary: 'red' }).success).toBe(false);
    expect(ThemeColorOverrides.safeParse({ primary: '#ABCDEF', skyTop: '#000000' }).success).toBe(true);
  });
});

describe('theme colours', () => {
  it('blends the short way round the wheel, and keeps a grey end on the other end’s hue', () => {
    expect(blendColors('#ff0000', '#0000ff', 0)).toBe('#ff0000');
    expect(blendColors('#ff0000', '#0000ff', 1)).toBe('#0000ff');
    // Red to blue the short way passes magenta, not green.
    expect(blendColors('#ff0000', '#0000ff', 0.5)).toBe(hslHex(300, 1, 0.5));
    // White to blue gets lighter blues, not a detour through red.
    expect(blendColors('#ffffff', '#0000ff', 0.5)).toBe(hslHex(240, 0.5, 0.75));
  });

  it('makes a deep shade 13 points darker in the same hue', () => {
    expect(deepShade(hslHex(200, 0.68, 0.55))).toBe(hslHex(200, 0.71, 0.42));
  });
});

describe('homeScreenLook', () => {
  it('is Party for a room that never picked, and for a custom theme not drawn yet', () => {
    const party = homeScreenLook({ ...themeWith(DRAWN), active: 'party' });
    expect(party.icons.any).toBe('/icons/party-hq-512.png');
    const undrawn = themeWith(DRAWN);
    expect(homeScreenLook({ ...undrawn, custom: { ...undrawn.custom, palette: null } })).toEqual(party);
  });

  it('names a custom theme’s sky in its icons, so a change of colours is a new icon', () => {
    const before = homeScreenLook(themeWith(DRAWN));
    const after = homeScreenLook(themeWith(withColorOverrides(DRAWN, { skyBottom: '#ffd700' })));
    expect(before.icons.touch).toMatch(/^\/uploads\/icon\/touch\/theme\/abc\.webp\?sky=/);
    expect(after.icons.touch).not.toBe(before.icons.touch);
    expect(after.backgroundColor).toBe('#ffd700');
  });
});
