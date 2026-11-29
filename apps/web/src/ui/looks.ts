import type { ThemeKind, ThemePalette } from '@playgiving/shared';
import { useEffect } from 'react';
import partyHqUrl from '../assets/party-hq.svg';
import santaUrl from '../assets/santa.webp';
import turkeyUrl from '../assets/turkey.webp';

/* The built-in looks and how a look dresses the page. No data fetching here, so the admin portal can wear them too. */

/** The app's own name. Shown until the server answers, which on a LAN is a blink, and wherever no room's theme applies. */
export const DEFAULT_TITLE = 'PartyHQ';

/** What falls across the background. */
export type Particles = 'leaves' | 'snow' | 'sparkles';

/** The pattern over the sky: drifting dots for a room's theme, still scan lines for PartyHQ's own screens. */
export type Pattern = 'dots' | 'lines';

/** Everything a theme changes: colours, the mascot in the title, what falls from the sky (if anything), the pattern, and the tab icon. Plus the event title. */
export type ThemeLook = {
  kind: ThemeKind;
  palette: ThemePalette;
  letters: string[];
  logo: string;
  particles: Particles | null;
  pattern: Pattern;
  favicon: string;
  title: string;
};

/** Golden hour: a warm sunset sky behind the turkey, leaves still falling. */
export const THANKSGIVING: Omit<ThemeLook, 'title'> = {
  kind: 'thanksgiving',
  palette: {
    sky: ['#e8674a', '#f79a55', '#ffc777', '#ffe8b5'],
    primary: '#ff7a1a',
    primaryDeep: '#e25800',
    highlight: '#ffc93c',
    pop: '#d81e5b',
    fresh: '#4fc24a',
    panel: '#37b6e9',
    panelDeep: '#1c86cf',
    confetti: ['#ff7a1a', '#ffc93c', '#d81e5b', '#e25800', '#f6a21c'],
  },
  // Harvest: gold, pumpkin, cream, cranberry, and corn husk.
  letters: ['#ffc93c', '#ff8a1f', '#fff5e1', '#e8384f', '#b5d15a'],
  logo: turkeyUrl,
  particles: 'leaves',
  pattern: 'dots',
  favicon: '/turkey.png',
};

/** A snowy winter night, Christmas red and evergreen, and a Santa who is not in a giving mood. */
export const XMAS: Omit<ThemeLook, 'title'> = {
  kind: 'xmas',
  palette: {
    sky: ['#0c2442', '#1b4a7a', '#4d86b8', '#d6ecfa'],
    primary: '#e23b3b',
    primaryDeep: '#b01e24',
    highlight: '#ffcf4a',
    pop: '#e0457b',
    fresh: '#22a05b',
    panel: '#1f9a73',
    panelDeep: '#137254',
    confetti: ['#ffffff', '#eaf6ff', '#ffffff', '#dff1ff'],
  },
  // Candy cane and tree: red, snow white, evergreen, and gold.
  letters: ['#ff4b4b', '#ffffff', '#35c46e', '#ffd34d'],
  logo: santaUrl,
  particles: 'snow',
  pattern: 'dots',
  favicon: '/santa.png',
};

/**
 * The app's own look, never a room's: the admin portal always wears it, and so do the screens before anyone is in a
 * room (login, the setup wizard). A party night sky with still scan lines behind the PartyHQ mark, and nothing falls.
 * `Wordmark` knows it by identity and shows the still `BrandMark`, so a room's look must never be this object.
 */
export const PARTY_HQ: ThemeLook = {
  kind: 'party',
  palette: {
    sky: ['#1c6fcf', '#3a63d6', '#5b56d7', '#7b4bd6'],
    primary: '#ff7a1a',
    primaryDeep: '#e25800',
    highlight: '#ffc93c',
    pop: '#ff3d8b',
    fresh: '#4fc24a',
    panel: '#37b6e9',
    panelDeep: '#1c86cf',
    confetti: ['#ff8a1f', '#ffc93c', '#ff4f9a', '#4fc3ff', '#b57bff'],
  },
  // The mascot's party colours: orange, sunny yellow, hot pink, sky blue, and purple.
  letters: ['#ff8a1f', '#ffc93c', '#ff4f9a', '#4fc3ff', '#b57bff'],
  logo: partyHqUrl,
  particles: null,
  pattern: 'lines',
  favicon: '/party-hq.svg',
  title: DEFAULT_TITLE,
};

/**
 * The default room theme, made from the brand: PartyHQ's sky, scan lines, letters, and mark, dressed for a party. Unlike
 * `PARTY_HQ` it is a room's look, so the title is the party's own in wobbling letters, the mark floats beside it as the
 * mascot, and sparkles fall.
 */
export const PARTY: Omit<ThemeLook, 'title'> = {
  kind: 'party',
  palette: PARTY_HQ.palette,
  letters: PARTY_HQ.letters,
  logo: PARTY_HQ.logo,
  particles: 'sparkles',
  pattern: 'lines',
  favicon: PARTY_HQ.favicon,
};

export const BUILT_IN_THEMES = { party: PARTY, thanksgiving: THANKSGIVING, xmas: XMAS } as const;

/**
 * The app's named colours a theme replaces, by the palette entry that fills them. Cranberry and
 * leaf are left alone on purpose: they mean danger and go (Reset all scores, Start the game), and
 * a theme must never turn a delete button green. A theme's pop and fresh colours still reach the
 * title letters and the falling bits.
 */
const TOKENS: [string, keyof Omit<ThemePalette, 'sky' | 'confetti'>][] = [
  ['--color-pumpkin', 'primary'],
  ['--color-pumpkin-deep', 'primaryDeep'],
  ['--color-gold', 'highlight'],
  ['--color-sky', 'panel'],
  ['--color-sky-deep', 'panelDeep'],
];

/** Dresses the whole page: colour variables on <html> (they beat the stylesheet's defaults), the browser bar colour, and the tab icon. */
export function useApplyTheme(look: ThemeLook): void {
  useEffect(() => {
    const root = document.documentElement.style;
    for (const [variable, key] of TOKENS) root.setProperty(variable, look.palette[key]);
    look.palette.sky.forEach((color, i) => root.setProperty(`--sky-${i}`, color));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', look.palette.sky[0]);
    document.querySelector('link[rel="icon"]')?.setAttribute('href', look.favicon);
    document.title = look.title;
  }, [look]);
}
