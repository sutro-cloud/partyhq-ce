import { CustomTheme, DEFAULT_SETTINGS, ThemeColorOverrides, ThemeKind, type ThemePalette, type ThemeState, msg, withColorOverrides } from '@playgiving/shared';
import sharp from 'sharp';
import { z } from 'zod';
import type { DrawLogo } from '../avatar/providers.ts';
import { type Db, kv } from '@playgiving/db';
import { eq } from 'drizzle-orm';
import { kvGet, kvSet } from '../db/kv.ts';
import { uploadUrl } from '../db/mappers.ts';
import { HttpError } from '../http-error.ts';
import type { Uploads } from '../media/uploads.ts';
import type { Realtime } from '../realtime/socket.ts';
import { readSettings } from '../settings/store.ts';
import { paletteFromLogo } from './palette.ts';

const ACTIVE_KEY = 'theme';
const CUSTOM_KEY = 'customTheme';

/**
 * The custom theme as stored: like the public shape, but with the logo's upload path, and `palette` as read off the
 * logo, before the host's `overrides` (which a theme saved before they existed does not have).
 */
const StoredCustom = CustomTheme.omit({ logoUrl: true }).extend({ logoPath: z.string().nullable(), overrides: ThemeColorOverrides.default({}) });
type StoredCustom = z.infer<typeof StoredCustom>;
const EMPTY: StoredCustom = { prompt: '', status: 'idle', error: null, palette: null, overrides: {}, logoPath: null };

/** What screens get: the logo's address, and the colours with the host's on top. */
function toPublic({ logoPath, palette, overrides, ...custom }: StoredCustom): CustomTheme {
  return { ...custom, palette: palette && withColorOverrides(palette, overrides), overrides, logoUrl: uploadUrl(logoPath) };
}

/** The sky a custom theme's logo is worn on, with the host's colours, for its home screen icons; null for a logo no room wears. */
export function customSkyOfLogo(db: Db, logoPath: string): ThemePalette['sky'] | null {
  for (const { value } of db.select({ value: kv.value }).from(kv).where(eq(kv.key, CUSTOM_KEY)).all()) {
    const custom = StoredCustom.safeParse(value);
    if (custom.success && custom.data.logoPath === logoPath && custom.data.palette) return withColorOverrides(custom.data.palette, custom.data.overrides).sky;
  }
  return null;
}

/** How close to the corner colour still counts as a flat background, when the AI did not leave it transparent. */
const FLAT = 34;
const LOGO_PX = 512;

/** Clears a flat background reachable from the edges, in place, if the corners agree on one. */
function clearFlatBackground(rgba: Buffer, width: number, height: number): void {
  const at = (x: number, y: number) => (y * width + x) * 4;
  const corner = at(0, 0);
  if (rgba[corner + 3]! < 128) return;
  const [r, g, b] = [rgba[corner]!, rgba[corner + 1]!, rgba[corner + 2]!];
  const near = (i: number) => rgba[i + 3]! > 0 && Math.hypot(rgba[i]! - r, rgba[i + 1]! - g, rgba[i + 2]! - b) < FLAT;
  if (![at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)].every(near)) return;
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const visit = (p: number) => {
    if (seen[p] || !near(p * 4)) return;
    seen[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (stack.length) {
    const p = stack.pop()!;
    rgba[p * 4 + 3] = 0;
    const x = p % width;
    if (x > 0) visit(p - 1);
    if (x < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < width * (height - 1)) visit(p + width);
  }
}

/** Turns whatever the AI returned into a trimmed, transparent logo, and reads the theme's colours off it. */
export async function prepareLogo(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().resize(LOGO_PX, LOGO_PX, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
  clearFlatBackground(data, info.width, info.height);
  const raw = { raw: { width: info.width, height: info.height, channels: 4 as const } };
  const trimmed = await sharp(data, raw).trim().png().toBuffer();
  const logo = await sharp(trimmed).resize(LOGO_PX, LOGO_PX, { fit: 'inside' }).webp({ quality: 90, alphaQuality: 95 }).toBuffer();
  const sample = await sharp(trimmed).resize(96, 96, { fit: 'inside' }).ensureAlpha().raw().toBuffer();
  return { logo, palette: paletteFromLogo(sample) };
}

/**
 * The look of every screen. Which theme is on lives in the kv table (Party until the host picks another); the custom
 * theme's prompt, colours, the host's own colours, and logo too. Generating a custom theme runs in the background like
 * an avatar does, and switches the party to it when it is ready.
 */
export class ThemeService {
  constructor(private readonly deps: { db: Db; uploads: Uploads; realtime: Realtime; drawLogoFor: (roomId: string) => DrawLogo | null }) {}

  private active(roomId: string): ThemeKind {
    const parsed = ThemeKind.safeParse((kvGet(this.deps.db, roomId, ACTIVE_KEY) as { active?: unknown } | null)?.active);
    return parsed.success ? parsed.data : 'party';
  }

  private custom(roomId: string): StoredCustom {
    const parsed = StoredCustom.safeParse(kvGet(this.deps.db, roomId, CUSTOM_KEY));
    return parsed.success ? parsed.data : EMPTY;
  }

  private saveCustom(roomId: string, next: StoredCustom): void {
    kvSet(this.deps.db, roomId, CUSTOM_KEY, next);
    this.deps.realtime.changed(roomId, 'theme');
  }

  /** The look before anyone logs in, when there is no room to read one from. */
  defaults(): ThemeState {
    return { active: 'party', custom: toPublic(EMPTY), title: DEFAULT_SETTINGS.eventTitle };
  }

  state(roomId: string): ThemeState {
    return { active: this.active(roomId), custom: toPublic(this.custom(roomId)), title: readSettings(this.deps.db, roomId).eventTitle };
  }

  setActive(roomId: string, active: ThemeKind): ThemeState {
    if (active === 'custom' && !this.custom(roomId).palette) throw new HttpError(409, msg('customThemeFirst'));
    kvSet(this.deps.db, roomId, ACTIVE_KEY, { active });
    this.deps.realtime.changed(roomId, 'theme');
    return this.state(roomId);
  }

  /** A restart kills the AI call, so a theme left generating would spin forever. */
  failInterrupted(): void {
    for (const { roomId } of this.deps.db.select({ roomId: kv.roomId }).from(kv).where(eq(kv.key, CUSTOM_KEY)).all()) {
      const custom = this.custom(roomId);
      if (custom.status === 'generating') kvSet(this.deps.db, roomId, CUSTOM_KEY, { ...custom, status: 'failed', error: 'Interrupted by a server restart' });
    }
  }

  /**
   * Replaces the host's own colours over the custom theme's. Not while a new one is drawing: its colours replace these.
   * The colours are the host's to choose, so none is corrected for contrast; the editor warns instead.
   */
  setColors(roomId: string, overrides: ThemeColorOverrides): ThemeState {
    const current = this.custom(roomId);
    if (!current.palette) throw new HttpError(409, msg('customThemeFirst'));
    if (current.status === 'generating') throw new HttpError(409, msg('themeAlreadyMaking'));
    this.saveCustom(roomId, { ...current, overrides });
    return this.state(roomId);
  }

  /** Back to the colours read off the logo. */
  resetColors(roomId: string): ThemeState {
    this.saveCustom(roomId, { ...this.custom(roomId), overrides: {} });
    return this.state(roomId);
  }

  /** Forgets the custom theme, the host's colours with it, and deletes its logo; a room wearing it goes back to Party. Not while one is drawing. */
  async clear(roomId: string): Promise<ThemeState> {
    const current = this.custom(roomId);
    if (current.status === 'generating') throw new HttpError(409, msg('themeAlreadyMaking'));
    kvSet(this.deps.db, roomId, CUSTOM_KEY, EMPTY);
    if (this.active(roomId) === 'custom') kvSet(this.deps.db, roomId, ACTIVE_KEY, { active: 'party' });
    await this.deps.uploads.remove(current.logoPath);
    this.deps.realtime.changed(roomId, 'theme');
    return this.state(roomId);
  }

  /** Draws a new custom theme. The host's colours belong to the old picture, so the new one starts without them. */
  generate(roomId: string, prompt: string): ThemeState['custom'] {
    const drawLogo = this.deps.drawLogoFor(roomId);
    if (!drawLogo) throw new HttpError(409, msg('noAiProviderForTheme'));
    const current = this.custom(roomId);
    if (current.status === 'generating') throw new HttpError(409, msg('themeAlreadyMaking'));
    this.saveCustom(roomId, { ...current, prompt, status: 'generating', error: null });
    void this.run(roomId, prompt, drawLogo);
    return this.state(roomId).custom;
  }

  private async run(roomId: string, prompt: string, drawLogo: DrawLogo): Promise<void> {
    const { uploads } = this.deps;
    let saved: string | null = null;
    try {
      const { logo, palette } = await prepareLogo((await drawLogo(prompt)).bytes);
      saved = await uploads.save('theme', logo, 'image/webp');
      const previous = this.custom(roomId);
      this.saveCustom(roomId, { prompt, status: 'idle', error: null, palette, overrides: {}, logoPath: saved });
      saved = null;
      await uploads.remove(previous.logoPath);
      kvSet(this.deps.db, roomId, ACTIVE_KEY, { active: 'custom' });
      this.deps.realtime.changed(roomId, 'theme');
    } catch (error) {
      await uploads.remove(saved);
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 300);
      this.saveCustom(roomId, { ...this.custom(roomId), status: 'failed', error: message });
    }
  }
}
