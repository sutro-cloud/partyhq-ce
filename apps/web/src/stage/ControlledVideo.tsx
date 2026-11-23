import type { GameVideo, VideoControl } from '@playgiving/shared';
import { useEffect, useRef } from 'react';
import { cn } from '../ui/cn.ts';
import { InstagramEmbed } from './InstagramEmbed.tsx';

/** The slice of a player the host remote drives, the same for YouTube and uploaded files. */
type Handle = { play(): void; pause(): void; seekBy(seconds: number): void; destroy(): void };

export type YouTubePlayer = {
  playVideo(): void;
  pauseVideo(): void;
  mute(): void;
  setVolume(volume: number): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  destroy(): void;
};
type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host: string;
      width: string;
      height: string;
      playerVars: Record<string, number>;
      events: { onReady: () => void; onStateChange?: (event: { data: number }) => void };
    },
  ) => YouTubePlayer;
};
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_PLAYING = 1;
const YT_BUFFERING = 3;
/** Browsers may refuse sound without a click on this page; after this long the player retries muted. */
const AUTOPLAY_CHECK_MS = 1500;

let youTubeApi: Promise<YouTubeApi> | null = null;
export function loadYouTubeApi(): Promise<YouTubeApi> {
  youTubeApi ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.append(script);
  });
  return youTubeApi;
}

function youTubeHandle(container: HTMLElement, youtubeId: string, onReady: (handle: Handle) => void): () => void {
  let player: YouTubePlayer | null = null;
  let cancelled = false;
  let autoplayCheck: ReturnType<typeof setTimeout> | undefined;
  const mount = document.createElement('div');
  container.append(mount);

  void loadYouTubeApi().then((YT) => {
    if (cancelled) return;
    player = new YT.Player(mount, {
      videoId: youtubeId,
      host: 'https://www.youtube-nocookie.com',
      width: '100%',
      height: '100%',
      playerVars: { rel: 0, playsinline: 1, autoplay: 0, enablejsapi: 1 },
      events: {
        onReady: () =>
          onReady({
            play: () => {
              player?.playVideo();
              clearTimeout(autoplayCheck);
              autoplayCheck = setTimeout(() => {
                const state = player?.getPlayerState();
                if (state !== YT_PLAYING && state !== YT_BUFFERING) {
                  player?.mute();
                  player?.playVideo();
                }
              }, AUTOPLAY_CHECK_MS);
            },
            pause: () => {
              clearTimeout(autoplayCheck);
              player?.pauseVideo();
            },
            seekBy: (seconds) => player?.seekTo(Math.max(0, player.getCurrentTime() + seconds), true),
            destroy: () => {},
          }),
      },
    });
  });

  return () => {
    cancelled = true;
    clearTimeout(autoplayCheck);
    player?.destroy();
    container.replaceChildren();
  };
}

function fileHandle(element: HTMLVideoElement): Handle {
  return {
    play: () => {
      element.play().catch(() => {
        element.muted = true;
        void element.play();
      });
    },
    pause: () => element.pause(),
    seekBy: (seconds) => {
      element.currentTime = Math.min(Math.max(0, element.currentTime + seconds), element.duration || Infinity);
    },
    destroy: () => {},
  };
}

/**
 * The main screen's overview video, driven by the host remote. It plays, pauses, and seeks to
 * match `control`; going fullscreen is the parent's layout change, so the player is never
 * re-created and keeps its position.
 */
export function ControlledVideo({ video, control, className }: { video: GameVideo; control: VideoControl; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLVideoElement>(null);
  const handleRef = useRef<Handle | null>(null);
  const controlRef = useRef(control);
  controlRef.current = control;
  /** The seek already on screen when this player mounted happened before it existed, so it is skipped. */
  const appliedSeek = useRef(control.seek?.id ?? 0);

  const youtubeId = video.kind === 'youtube' ? video.youtubeId : null;
  useEffect(() => {
    const ready = (handle: Handle) => {
      handleRef.current = handle;
      if (controlRef.current.playing) handle.play();
    };
    if (youtubeId && containerRef.current) {
      const cleanup = youTubeHandle(containerRef.current, youtubeId, ready);
      return () => {
        handleRef.current = null;
        cleanup();
      };
    }
    if (fileRef.current) ready(fileHandle(fileRef.current));
    return () => {
      handleRef.current = null;
    };
  }, [youtubeId]);

  useEffect(() => {
    if (control.playing) handleRef.current?.play();
    else handleRef.current?.pause();
  }, [control.playing]);

  useEffect(() => {
    const seek = control.seek;
    if (!seek || seek.id <= appliedSeek.current) return;
    appliedSeek.current = seek.id;
    handleRef.current?.seekBy(seek.bySec);
  }, [control.seek]);

  if (video.kind === 'youtube') return <div ref={containerRef} className={cn('bg-ink [&>iframe]:size-full', className)} />;
  // Instagram's player cannot be driven from the remote; only the full-screen layout applies.
  if (video.kind === 'instagram') return <InstagramEmbed instagramId={video.instagramId} className={className} />;
  return <video ref={fileRef} className={cn('bg-ink object-contain', className)} src={video.url} playsInline />;
}
