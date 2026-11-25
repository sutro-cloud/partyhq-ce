import type { GalleryPhoto } from '@playgiving/shared';
import { useGallery } from '../api/queries.ts';

/** Rows of photos, top to bottom; each drifts its own way at its own pace. */
const LANES = 3;
/** Each photo crosses about this many seconds' worth of a lap, so a lane with more photos takes longer to loop, at the same speed. */
const SECONDS_PER_PHOTO = 9;
const MIN_LAP_SECONDS = 45;
const TILTS = [-4, 3, -2, 4, -3, 2];

function Lane({ photos, index, height }: { photos: GalleryPhoto[]; index: number; height: number }) {
  // Two identical laps, each at least the screen's width, slide by one lap and start over: a seamless loop.
  const lap = (
    <div className="flex shrink-0 items-center justify-around gap-[5vh] px-[2.5vh]" style={{ minWidth: '100vw' }}>
      {photos.map((photo, i) => (
        <img
          key={photo.id}
          src={photo.url}
          alt=""
          decoding="async"
          className="shrink-0 rounded-[1vh] border-[0.9vh] border-white object-cover shadow-[0_1.2vh_2.4vh_rgb(0_0_0/0.35)]"
          style={{ height: `${height}vh`, aspectRatio: `${photo.width} / ${photo.height}`, rotate: `${TILTS[(i + index * 2) % TILTS.length]}deg` }}
        />
      ))}
    </div>
  );
  return (
    <div
      className="flex w-max animate-marquee"
      style={{
        animationDuration: `${Math.max(MIN_LAP_SECONDS, photos.length * SECONDS_PER_PHOTO) * (1 + index * 0.18)}s`,
        animationDirection: index % 2 === 1 ? 'reverse' : 'normal',
      }}
    >
      {lap}
      {lap}
    </div>
  );
}

/**
 * The room's party photos drifting across the TV podium's background in rows, alternating
 * directions, behind a wash of the theme's sky so the winners stay the brightest thing on screen.
 */
export function PhotoDrift() {
  const photos = useGallery().data ?? [];
  if (photos.length === 0) return null;
  const lanes = Math.min(LANES, photos.length);
  const rows = Array.from({ length: lanes }, (_, lane) => photos.filter((_, i) => i % lanes === lane));
  const height = 100 / lanes - 8;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="flex h-full flex-col justify-around">
        {rows.map((row, i) => (
          <Lane key={i} photos={row} index={i} height={Math.min(height, 30)} />
        ))}
      </div>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, var(--sky-0), var(--sky-2))', opacity: 0.25 }} />
    </div>
  );
}
