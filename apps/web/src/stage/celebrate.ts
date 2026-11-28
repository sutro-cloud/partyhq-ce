import { isCelebration, type Game, type LiveState, type PlayerId } from '@playgiving/shared';
import { useEffect, useRef } from 'react';
import { lineup, liveGame, type Show } from '../api/queries.ts';
import { celebrationConfetti } from '../lib/confetti.ts';

/** The crowd cheering "yay!" with clapping, made with ElevenLabs sound effects and kept as an app asset. */
const CHEER_URL = `${import.meta.env.BASE_URL}sounds/celebration.mp3`;
let cheer: HTMLAudioElement | null = null;

/** The cheer and a burst of confetti, for the TV only. A new cheer restarts one still playing. */
export function celebrate(): void {
  cheer ??= Object.assign(new Audio(CHEER_URL), { preload: 'auto' });
  cheer.currentTime = 0;
  void cheer.play().catch(() => {});
  celebrationConfetti();
}

/** Loads the cheer ahead of time, so the first celebration is not late. */
export function preloadCheer(): void {
  cheer ??= Object.assign(new Audio(CHEER_URL), { preload: 'auto' });
}

const rostersOf = (show: Show, game: Game) => lineup(show, game).map((r) => ({ teamId: r.team.id, playerIds: r.players.map((p) => p.id as PlayerId) }));

/**
 * Watches the show for the moments worth a cheer (see `isCelebration`) and celebrates each one on
 * the TV. A TV that joins mid-game has no earlier state, so it never cheers for the past.
 */
export function useCelebrations(state: LiveState | undefined, show: Show | undefined, enabled: boolean): void {
  const previous = useRef<LiveState | undefined>(undefined);
  useEffect(() => {
    if (enabled) preloadCheer();
  }, [enabled]);
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (!enabled || !before || !state || !show || !('gameId' in state)) return;
    const game = liveGame(show, state);
    if (game && isCelebration(before, state, game.type, rostersOf(show, game))) celebrate();
  }, [enabled, state, show]);
}
