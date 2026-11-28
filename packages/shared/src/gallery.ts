import { z } from 'zod';
import { GalleryPhotoId } from './ids.ts';

/**
 * A party photo the host uploaded. Only a compressed copy is kept (WebP, at most
 * `GALLERY_MAX_SIDE` pixels on its long side); the original is deleted once it is made.
 */
export const GalleryPhoto = z.object({ id: GalleryPhotoId, url: z.string(), width: z.number().int().positive(), height: z.number().int().positive() });
export type GalleryPhoto = z.infer<typeof GalleryPhoto>;

/** Sharp on a 4K TV at the sizes the podium shows photos, at a few hundred KB each. */
export const GALLERY_MAX_SIDE = 1280;
/** Per room, so the TV never downloads more than it can show. */
export const GALLERY_MAX_PHOTOS = 300;
