// Keeping a control where it is while the page around it re-lays out (the shared year slider re-draws every card).

/** Scrolls by however far `el` moved from `top` (its distance from the window top before a change): now, and again
 *  over the next two frames for charts that measure themselves and draw a frame later. */
export function keepInView(el: HTMLElement, top: number): void {
  const fix = () => {
    const d = el.getBoundingClientRect().top - top;
    if (Math.abs(d) >= 0.5) window.scrollBy(0, d);
  };
  fix();
  requestAnimationFrame(() => { fix(); requestAnimationFrame(fix); });
}

let release: (() => void) | null = null;

/**
 * While a pointer is down on `el` (a slider), every card above it keeps its current height (new content that would
 * make it taller is clipped for that moment) and the browser's own scroll anchoring is off, so nothing above the
 * slider moves and the page does not scroll. When the pointer is lifted the cards take their new height and the
 * page is scrolled by the difference, so the slider stays where it was.
 */
export function holdCardsAbove(el: HTMLElement): void {
  release?.();
  const top = el.getBoundingClientRect().top;
  const held = [...document.querySelectorAll<HTMLElement>('.card')]
    .filter((c) => !c.contains(el) && c.getBoundingClientRect().bottom <= top);
  for (const c of held) {
    c.style.height = `${c.getBoundingClientRect().height}px`;
    c.style.overflow = 'clip';
  }
  const root = document.documentElement;
  root.style.overflowAnchor = 'none';
  const done = () => {
    window.removeEventListener('pointerup', done);
    window.removeEventListener('pointercancel', done);
    release = null;
    const at = el.getBoundingClientRect().top;
    for (const c of held) {
      c.style.height = '';
      c.style.overflow = '';
    }
    root.style.overflowAnchor = '';
    keepInView(el, at);
  };
  window.addEventListener('pointerup', done);
  window.addEventListener('pointercancel', done);
  release = done;
}

/*
 * Tabs, chips and rows that set a SHARED filter (a decision tab, a top-country row, the Sector/Licence switches)
 * re-filter every chart on the page, so cards ABOVE the control change height and the control slides away. Chrome
 * hides this with CSS scroll anchoring; Safari (every iPhone browser) has none, so the window lands in another
 * section. `holdPosition` does the anchoring itself for every browser: it remembers where the touched element is,
 * turns native anchoring off for a moment (so the two never fight) and, for a few frames after the change, scrolls
 * by however far the element moved.
 */

let touched: { el: Element; card: Element | null } | null = null;

function remember(e: Event) {
  const el = e.target instanceof Element ? e.target : document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return;
  touched = { el, card: el.closest('.card') ?? el.closest('[id]') };
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', remember, { capture: true, passive: true });
  document.addEventListener('keydown', remember, { capture: true, passive: true });
}

/** The element the reader last pressed or typed in, if it is still on the page (else its card). */
export function lastTouched(): Element | null {
  if (!touched) return null;
  if (touched.el.isConnected) return touched.el;
  return touched.card?.isConnected ? touched.card : null;
}

/** ~0.4 s: charts that measure themselves (ResizeObserver) settle a frame or two after the render. */
const HOLD_FRAMES = 24;
let holding = 0;
let before = ['', ''];

/**
 * Call right before a state change: holds `anchor` (default: the element last touched) at its current place on
 * screen. Stops as soon as something else scrolls the page (the reader, or a deliberate scrollTo).
 */
export function holdPosition(anchor: Element | null = lastTouched()): void {
  if (typeof window === 'undefined' || !anchor) return;
  const top = anchor.getBoundingClientRect().top;
  if (release || top < -window.innerHeight || top > 2 * window.innerHeight) return; // slider held / off screen
  // A pressed chip or row can be removed by the change itself (a chosen country leaves the list): its card stands in.
  const card = anchor === touched?.el ? touched.card : null;
  const cardTop = card?.getBoundingClientRect().top ?? 0;
  // Native anchoring off on html AND body (Chromium still anchors with html alone, and it prefers the focused
  // control, which is wrong for a "Show more" button under a growing list).
  const root = document.documentElement;
  const body = document.body;
  if (holding++ === 0) {
    before = [root.style.overflowAnchor, body.style.overflowAnchor];
    root.style.overflowAnchor = 'none';
    body.style.overflowAnchor = 'none';
  }
  let expected = window.scrollY;
  let frames = 0;
  const step = () => {
    const [el, from] = anchor.isConnected ? [anchor, top] : card?.isConnected ? [card, cardTop] : [null, 0];
    if (el && Math.abs(window.scrollY - expected) <= 1) {
      const delta = el.getBoundingClientRect().top - from;
      if (Math.abs(delta) >= 0.5) {
        window.scrollBy(0, delta);
        expected = window.scrollY;
      }
      if (++frames < HOLD_FRAMES) { requestAnimationFrame(step); return; }
    }
    if (--holding === 0) { root.style.overflowAnchor = before[0]; body.style.overflowAnchor = before[1]; }
  };
  requestAnimationFrame(step);
}
