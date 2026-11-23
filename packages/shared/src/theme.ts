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
