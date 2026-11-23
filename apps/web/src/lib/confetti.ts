import confetti from 'canvas-confetti';

const PARTY_COLORS = ['#ff7a1a', '#ffc93c', '#d81e5b', '#4fc24a', '#37b6e9', '#7b4bd6', '#fff5e1'];
const base = { colors: PARTY_COLORS, disableForReducedMotion: true, zIndex: 60 } as const;

export function burst(x = 0.5, y = 0.55): void {
  void confetti({ ...base, particleCount: 140, spread: 100, startVelocity: 52, scalar: 1.25, origin: { x, y } });
}

function sideCannons(): void {
  void confetti({ ...base, particleCount: 60, angle: 60, spread: 65, startVelocity: 62, scalar: 1.2, origin: { x: 0, y: 0.75 } });
  void confetti({ ...base, particleCount: 60, angle: 120, spread: 65, startVelocity: 62, scalar: 1.2, origin: { x: 1, y: 0.75 } });
}

/** One big celebration: a burst from the middle and both side cannons at once. */
export function celebrationConfetti(): void {
  burst(0.5, 0.45);
  sideCannons();
}

/** Keeps cannons firing until the returned stop function runs. */
export function confettiLoop(everyMs = 1600): () => void {
  sideCannons();
  const id = setInterval(sideCannons, everyMs);
  return () => {
    clearInterval(id);
    confetti.reset();
  };
}
