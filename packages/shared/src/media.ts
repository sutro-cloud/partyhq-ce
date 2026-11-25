const MB = 1024 * 1024;

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const UPLOAD_KINDS = {
  photo: { mimes: IMAGE_MIMES, maxBytes: 20 * MB },
  avatar: { mimes: [...IMAGE_MIMES, 'image/gif'], maxBytes: 20 * MB },
  /** Party photos the host uploads; the server keeps only a compressed copy. */
  gallery: { mimes: IMAGE_MIMES, maxBytes: 30 * MB },
  /** Logos the AI draws for custom themes. */
  theme: { mimes: IMAGE_MIMES, maxBytes: 20 * MB },
  video: { mimes: ['video/mp4', 'video/webm', 'video/quicktime'], maxBytes: 800 * MB },
  music: {
    mimes: [
      'audio/mpeg',
      'audio/mp3',
      'audio/mp4',
      'audio/x-m4a',
      'audio/aac',
      'audio/ogg',
      'audio/wav',
      'audio/x-wav',
      'audio/webm',
      'video/mp4',
    ],
    maxBytes: 200 * MB,
  },
} as const satisfies Record<string, { mimes: readonly string[]; maxBytes: number }>;

export type UploadKind = keyof typeof UPLOAD_KINDS;

export function isAcceptedUpload(kind: UploadKind, mime: string): boolean {
  return (UPLOAD_KINDS[kind].mimes as readonly string[]).includes(mime);
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (YOUTUBE_ID.test(text)) return text;

  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let candidate: string | null | undefined = null;
  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = url.pathname.split('/');
    candidate = first === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live', 'v'].includes(first ?? '') ? second : null;
  }
  return candidate && YOUTUBE_ID.test(candidate) ? candidate : null;
}

const INSTAGRAM_ID = /^[A-Za-z0-9_-]{5,40}$/;

/** The shortcode of an Instagram post, reel, or IGTV link (instagram.com/reel/<code>/, instagr.am/p/<code>). */
export function parseInstagramId(input: string): string | null {
  let url: URL;
  try {
    const text = input.trim();
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.)/, '');
  if (host !== 'instagram.com' && host !== 'instagr.am') return null;
  const parts = url.pathname.split('/').filter(Boolean);
  // A post link can carry the author first: instagram.com/<user>/reel/<code>/.
  const at = parts.findIndex((part) => ['p', 'reel', 'reels', 'tv'].includes(part));
  const candidate = at === -1 ? null : parts[at + 1];
  return candidate && INSTAGRAM_ID.test(candidate) ? candidate : null;
}

export type VideoLink = { kind: 'youtube'; youtubeId: string } | { kind: 'instagram'; instagramId: string };

/** A game's video link: YouTube or Instagram, or null for anything else. */
export function parseVideoLink(input: string): VideoLink | null {
  const youtubeId = parseYouTubeId(input);
  if (youtubeId) return { kind: 'youtube', youtubeId };
  const instagramId = parseInstagramId(input);
  return instagramId ? { kind: 'instagram', instagramId } : null;
}

/** Instagram's link for a post or reel. One form everywhere, so a link saved and a link downloaded from compare equal. */
export const instagramUrl = (instagramId: string) => `https://www.instagram.com/p/${instagramId}/`;

/** The link a host would paste back in, for showing a saved video in the editor. */
export function videoLinkUrl(video: VideoLink): string {
  return video.kind === 'youtube' ? `https://youtu.be/${video.youtubeId}` : instagramUrl(video.instagramId);
}
