import { APP_ICON_KINDS, APP_ICON_PX, type AppIconKind, type ThemePalette } from '@playgiving/shared';
import sharp from 'sharp';
import type { Uploads } from '../media/uploads.ts';

/** How much of the icon the art fills. A maskable icon may be cut to a circle, so its art keeps to the middle. */
const ART_SHARE: Record<AppIconKind, number> = { touch: 0.86, any: 0.86, maskable: 0.64 };

/** The theme's art on its own sky, as a square, opaque PNG: a phone shows a transparent icon on black. */
export async function drawAppIcon(art: Buffer, sky: readonly string[], kind: AppIconKind): Promise<Buffer> {
  const px = APP_ICON_PX[kind];
  const background = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}"><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[3]}"/></linearGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const inner = Math.round(px * ART_SHARE[kind]);
  const sized = await sharp(art)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  // Sharp composites last in a pipeline, so the alpha comes off in a second pass.
  const icon = await sharp(background)
    .composite([{ input: sized, gravity: 'centre' }])
    .png()
    .toBuffer();
  return sharp(icon).removeAlpha().png().toBuffer();
}

/** A custom theme logo's upload path: anything else is not ours to draw. */
const THEME_LOGO = /^theme\/[0-9a-f-]+\.webp$/;
const KEEP = 24;

/**
 * Home screen icons for custom themes, drawn from the logo on first request, on the sky the room wears it on (the host
 * may have changed its colours). The icon's address names the logo and that sky (`customAppIcon`), so it can be cached
 * for good; the sky is always read from the room, never taken from the address.
 */
export class AppIcons {
  private readonly drawn = new Map<string, Promise<Buffer>>();
  constructor(
    private readonly uploads: Uploads,
    private readonly skyOf: (logoPath: string) => ThemePalette['sky'] | null,
  ) {}

  /** The icon, or null when the kind or the logo is not one. */
  get(kind: string, logoPath: string): Promise<Buffer> | null {
    if (!(APP_ICON_KINDS as readonly string[]).includes(kind) || !THEME_LOGO.test(logoPath)) return null;
    const sky = this.skyOf(logoPath);
    if (!sky) return null;
    const key = `${kind}:${logoPath}:${sky.join('')}`;
    let icon = this.drawn.get(key);
    if (!icon) {
      icon = this.draw(kind as AppIconKind, logoPath, sky);
      icon.catch(() => this.drawn.delete(key));
      this.drawn.set(key, icon);
      // Oldest out first; a party has one logo, so this only bounds a server that hosts many.
      if (this.drawn.size > KEEP) this.drawn.delete(this.drawn.keys().next().value!);
    }
    return icon;
  }

  private async draw(kind: AppIconKind, logoPath: string, sky: ThemePalette['sky']): Promise<Buffer> {
    return drawAppIcon(await this.uploads.read(logoPath), sky, kind);
  }
}
