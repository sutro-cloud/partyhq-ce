import { z } from 'zod';

/** The look of every screen: two built in, and one the host describes in words for the AI to draw. */
export const THEME_KINDS = ['thanksgiving', 'xmas', 'custom'] as const;
export const ThemeKind = z.enum(THEME_KINDS);
export type ThemeKind = z.infer<typeof ThemeKind>;

const Hex = z.string().regex(/^#[0-9a-f]{6}$/i);

/**
 * The colours a theme swaps in. `sky` is the screen background from top to horizon; the rest
 * replace the app's named colours (buttons, highlights, panels). Dark ink and cream paper stay
 * the same in every theme, so text keeps its contrast.
 */
export const ThemePalette = z.object({
  sky: z.tuple([Hex, Hex, Hex, Hex]),
  primary: Hex,
  primaryDeep: Hex,
  highlight: Hex,
  pop: Hex,
  fresh: Hex,
  panel: Hex,
  panelDeep: Hex,
  /** Colours for the falling bits and the wobbly title letters. */
  confetti: z.array(Hex).min(3).max(6),
});
export type ThemePalette = z.infer<typeof ThemePalette>;

export const CUSTOM_PROMPT_MAX = 300;

export const CustomTheme = z.object({
  prompt: z.string(),
  status: z.enum(['idle', 'generating', 'failed']),
  error: z.string().nullable(),
  /** Null until a theme has been generated. */
  palette: ThemePalette.nullable(),
  logoUrl: z.string().nullable(),
});
export type CustomTheme = z.infer<typeof CustomTheme>;

/**
 * What every screen needs to dress itself, before anyone signs in: which theme is on, the custom
 * one if there is one, and the event title from Settings for the wordmark and the browser tab.
 */
export const ThemeState = z.object({ active: ThemeKind, custom: CustomTheme, title: z.string() });
export type ThemeState = z.infer<typeof ThemeState>;

export const SetThemeBody = z.object({ active: ThemeKind });
export const GenerateThemeBody = z.object({ prompt: z.string().trim().min(3).max(CUSTOM_PROMPT_MAX) });

/** The home screen icons a phone saves when someone adds the app: Safari's, and the web manifest's plain and maskable ones. */
export const APP_ICON_KINDS = ['touch', 'any', 'maskable'] as const;
export type AppIconKind = (typeof APP_ICON_KINDS)[number];
/** Each icon's width and height, in pixels. */
export const APP_ICON_PX: Record<AppIconKind, number> = { touch: 180, any: 512, maskable: 512 };

/** What a phone's home screen shows for a room: its icons, and the colours around the app while it opens. */
export type HomeScreenLook = { icons: Record<AppIconKind, string>; themeColor: string; backgroundColor: string };

const BUILT_IN_HOME_SCREENS: Record<Exclude<ThemeKind, 'custom'>, HomeScreenLook> = {
  thanksgiving: {
    icons: { touch: '/apple-touch-icon.png', any: '/icon-512.png', maskable: '/icon-maskable-512.png' },
    themeColor: '#e8674a',
    backgroundColor: '#ffe8b5',
  },
  xmas: {
    icons: { touch: '/icons/xmas-180.png', any: '/icons/xmas-512.png', maskable: '/icons/xmas-maskable-512.png' },
    themeColor: '#0c2442',
    backgroundColor: '#d6ecfa',
  },
};

/** The app's own home screen look, for a phone that adds it before anyone is in a room. */
export const PARTY_HQ_HOME_SCREEN: HomeScreenLook = {
  icons: { touch: '/icons/party-hq-180.png', any: '/icons/party-hq-512.png', maskable: '/icons/party-hq-maskable-512.png' },
  themeColor: '#24145c',
  backgroundColor: '#24145c',
};
export const APP_NAME = 'Party HQ';

/** A custom theme's icons are drawn by the server from its logo, at `/uploads/icon/<kind>/<the logo's upload path>`. */
export const customAppIcon = (logoUrl: string, kind: AppIconKind): string => logoUrl.replace(/^\/uploads\//, `/uploads/icon/${kind}/`);

/** The room's home screen look follows its theme, as every screen does: a custom theme not drawn yet is Thanksgiving. */
export function homeScreenLook(theme: ThemeState): HomeScreenLook {
  const { palette, logoUrl } = theme.custom;
  if (theme.active === 'custom' && palette && logoUrl) {
    const icons = Object.fromEntries(APP_ICON_KINDS.map((kind) => [kind, customAppIcon(logoUrl, kind)])) as HomeScreenLook['icons'];
    return { icons, themeColor: palette.sky[0], backgroundColor: palette.sky[3] };
  }
  return BUILT_IN_HOME_SCREENS[theme.active === 'xmas' ? 'xmas' : 'thanksgiving'];
}

/** The web manifest a phone reads to add the app to its home screen. */
export const WebManifest = z.object({
  id: z.string(),
  name: z.string(),
  short_name: z.string(),
  start_url: z.string(),
  scope: z.string(),
  display: z.literal('standalone'),
  background_color: z.string(),
  theme_color: z.string(),
  icons: z.array(z.object({ src: z.string(), sizes: z.string(), type: z.string(), purpose: z.enum(['any', 'maskable']) })),
});
export type WebManifest = z.infer<typeof WebManifest>;
