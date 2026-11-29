import type { Song } from '@playgiving/shared';
import { useIsPresent } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useT } from '../i18n/index.ts';
import { loadYouTubeApi, type YouTubePlayer } from './ControlledVideo.tsx';
import { useTakeover } from './takeover.ts';

/** Playing, paused where it is (a resume picks up there), or stopped back at the start. */
export type SongState = 'playing' | 'paused' | 'stopped';

const YT_ENDED = 0;

/**
 * The TV's game song. A file, or a YouTube song whose audio the server downloaded, plays in an
 * audio element; a YouTube song still downloading (or that YouTube refused) plays in YouTube's
 * own small player in the corner. Either one loops. The views drive
 * it with `state`, and a view on its way out goes quiet at once.
 */
export function SongPlayer({ song, state, volume = 1 }: { song: Song; state: SongState; /** 0 to 1; dips under a voice. */ volume?: number }) {
  const present = useIsPresent();
  const wanted: SongState = present ? state : 'paused';
  // A super celebration brings its own sound; the song goes quiet under it and comes back after.
  const level = useTakeover() ? 0 : volume;
  if (song.kind === 'file') return <FileSong url={song.url} state={wanted} volume={level} />;
  // A YouTube song plays from the server once its audio is downloaded; YouTube's player is the fallback.
  return song.audio.state === 'ready' ? (
    <FileSong url={song.audio.url} state={wanted} volume={level} />
  ) : (
    <YouTubeSong youtubeId={song.youtubeId} state={wanted} volume={level} />
  );
}

function FileSong({ url, state, volume }: { url: string; state: SongState; volume: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    if (state === 'playing') element.play().catch(() => {});
    else element.pause();
    if (state === 'stopped') element.currentTime = 0;
  }, [state]);
  return <audio ref={audio} src={url} loop preload="auto" />;
}

function YouTubeSong({ youtubeId, state, volume }: { youtubeId: string; state: SongState; volume: number }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubePlayer | null>(null);
  // The player loads after the view does; it catches up to the latest wish once it is ready.
  const wanted = useRef(state);
  wanted.current = state;

  useEffect(() => {
    const container = box.current;
    if (!container) return;
    let cancelled = false;
    let created: YouTubePlayer | null = null;
    const mount = document.createElement('div');
    container.append(mount);
    void loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      const made: YouTubePlayer = new YT.Player(mount, {
        videoId: youtubeId,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { rel: 0, playsinline: 1, autoplay: 0, controls: 0, disablekb: 1, enablejsapi: 1 },
        events: {
          onReady: () => {
            player.current = made;
            apply(made, wanted.current);
          },
          // Loop: start over when the video ends, if the game still wants music.
          onStateChange: ({ data }) => {
            if (data === YT_ENDED && wanted.current === 'playing') {
              made.seekTo(0, true);
              made.playVideo();
            }
          },
        },
      });
      created = made;
    });
    return () => {
      cancelled = true;
      player.current = null;
      created?.destroy();
      container.replaceChildren();
    };
  }, [youtubeId]);

  useEffect(() => {
    if (player.current) apply(player.current, state);
  }, [state]);

  useEffect(() => {
    player.current?.setVolume(Math.round(volume * 100));
  }, [volume]);

  return (
    <div
      aria-label={t.stage.songPlayer}
      className="pointer-events-none fixed end-[1.5vmin] bottom-[1.5vmin] z-30 aspect-video w-[16vmin] overflow-hidden rounded-[1.2vmin] border-[0.4vmin] border-ink bg-ink shadow-[0_0.6vmin_0_0_var(--color-ink)]"
    >
      <div ref={box} className="size-full" />
    </div>
  );
}

function apply(player: YouTubePlayer, state: SongState) {
  if (state === 'playing') player.playVideo();
  else player.pauseVideo();
  if (state === 'stopped') player.seekTo(0, true);
}
