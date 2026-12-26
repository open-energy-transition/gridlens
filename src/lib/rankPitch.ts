import { useSyncExternalStore } from 'react';

// The dot spacing of the overview's "Most adopted tools" rows, shared so the other ranked dot rows on the page
// ("Who builds the open-source tools") draw dots of the same size and spacing; their unit adapts to fit instead.
let pitch = 0;
const subs = new Set<() => void>();

/** Called by the reference chart whenever its layout changes. */
export function publishRankPitch(p: number) {
  if (p === pitch) return;
  pitch = p;
  subs.forEach((f) => f());
}

/** The reference spacing in px, or 0 while that chart is not on the page. */
export function useRankPitch(): number {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => pitch, () => 0);
}
