/**
 * Keeps the hero dot field's build-up smooth: while it may grow, the catalogue index waits before it is parsed (the
 * parse and the charts' first render are one long main-thread task, 0.65 s on a 4x slower CPU, which froze the
 * build-up half way), and the details wait before they are merged. `holdIndex()` (home page, before the first render)
 * holds until the field either reports that it is out of view (`growEnded()`: nothing to keep smooth, so the index is
 * parsed before anyone scrolls there) or has grown; `afterGrow()` resolves at once when nothing is held. Every hold
 * has a time limit, so a stalled animation cannot keep the charts away.
 */
export const MAX_HOLD_MS = 3500;
/** From the first script to the end of a build-up on a slow phone (boot ~1.3 s + 2.4 s growth + fades). */
export const FIRST_HOLD_MS = 5000;

let release: (() => void) | null = null;
let held: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function hold(ms: number): void {
  held ??= new Promise<void>((resolve) => { release = resolve; });
  clearTimeout(timer);
  timer = setTimeout(growEnded, ms);
}

/** Called before the first render on the home page, where the field will build up. */
export function holdIndex(): void { hold(FIRST_HOLD_MS); }

/** The build-up has started: hold until it ends (or `MAX_HOLD_MS`). */
export function growStarted(): void { hold(MAX_HOLD_MS); }

/** The build-up has ended, or will not run now (the field is out of view). */
export function growEnded(): void {
  clearTimeout(timer);
  release?.();
  release = null;
  held = null;
}

/** Resolves when nothing is held (at once if nothing is). */
export function afterGrow(): Promise<void> {
  return held ?? Promise.resolve();
}
