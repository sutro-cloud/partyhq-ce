import { useEffect, type RefObject } from 'react';

type Leg = 'top' | 'down' | 'bottom' | 'up';

/** How far the soft fade reaches into an edge that has more text beyond it. */
const FADE = '1.1em';

/**
 * The mask an auto-scrolled element should wear: it fades whichever edge hides more text, using
 * the --fade-top and --fade-bottom the hook sets (0px when there is nothing beyond that edge).
 */
export const AUTO_SCROLL_MASK =
  'linear-gradient(to bottom, transparent 0, #000 var(--fade-top, 0px), #000 calc(100% - var(--fade-bottom, 0px)), transparent 100%)';

/** Reading pace going down, a gentle glide coming back up, and how long to rest at each end, in lines and milliseconds. */
const PACE = { downLinesPerSec: 0.45, upLinesPerSec: 1.4, holdTopMs: 4000, holdBottomMs: 3000 };

/**
 * Scrolls an element that holds more than it can show, for a screen nobody can touch: rest at the
 * top, scroll down at reading pace, rest at the end, glide back up, and start over. Does nothing
 * while everything fits. `restartKey` sends it back to the top (a different game, say).
 */
export function useAutoScroll(ref: RefObject<HTMLElement | null>, restartKey: unknown): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lineHeight = 0;
    const measure = () => {
      const style = getComputedStyle(el);
      lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    let leg: Leg = 'top';
    let restUntil = performance.now() + PACE.holdTopMs;
    let position = 0;
    let last = performance.now();
    let frame = 0;
    let fades = '';
    el.scrollTop = 0;
    const fade = (top: boolean, bottom: boolean) => {
      const next = `${top}:${bottom}`;
      if (next === fades) return;
      fades = next;
      el.style.setProperty('--fade-top', top ? FADE : '0px');
      el.style.setProperty('--fade-bottom', bottom ? FADE : '0px');
    };

    const tick = (now: number) => {
      const seconds = Math.min(now - last, 100) / 1000;
      last = now;
      const end = el.scrollHeight - el.clientHeight;
      if (end <= 1) {
        // Everything fits (or a resize made it fit): sit at the top until that changes.
        leg = 'top';
        restUntil = now + PACE.holdTopMs;
        position = 0;
      } else if (leg === 'top' || leg === 'bottom') {
        if (now >= restUntil) leg = leg === 'top' ? 'down' : 'up';
      } else if (leg === 'down') {
        position = Math.min(end, position + lineHeight * PACE.downLinesPerSec * seconds);
        if (position >= end) [leg, restUntil] = ['bottom', now + PACE.holdBottomMs];
      } else {
        position = Math.max(0, position - lineHeight * PACE.upLinesPerSec * seconds);
        if (position <= 0) [leg, restUntil] = ['top', now + PACE.holdTopMs];
      }
      el.scrollTop = position;
      fade(position > 1, position < end - 1);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref, restartKey]);
}
