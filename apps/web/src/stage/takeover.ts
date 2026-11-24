import { useSyncExternalStore } from 'react';

/** Whether a super celebration fills the TV right now, so the game's song can make way for its sound. */
let active = false;
const listeners = new Set<() => void>();

export function setTakeover(on: boolean): void {
  if (on === active) return;
  active = on;
  listeners.forEach((listener) => listener());
}

export function useTakeover(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => active,
  );
}
