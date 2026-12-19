import { useCallback, useEffect, useState } from 'react';

/** The width of an element, kept up to date. Returns a ref callback and the width (0 until measured). */
export function useWidth<T extends HTMLElement>(): [(el: T | null) => void, number] {
  const [el, setEl] = useState<T | null>(null);
  const [width, setWidth] = useState(0);
  // Measured as soon as the element is there, so the dots are in the first paint.
  const attach = useCallback((node: T | null) => {
    setEl(node);
    if (node) setWidth(node.getBoundingClientRect().width);
  }, []);
  useEffect(() => {
    if (!el) return;
    const seen = new ResizeObserver(() => setWidth(el.getBoundingClientRect().width));
    seen.observe(el);
    return () => seen.disconnect();
  }, [el]);
  return [attach, width];
}

const FILL_MS = 1100;

/**
 * For the dots' fill-in: a class for the chart's wrapper. `dots-wait` until the chart is first scrolled into view,
 * `dots-in` while the dots appear, then nothing, so later changes (filters, more rows) are drawn at once.
 * With prefers-reduced-motion there is no animation.
 */
export function useFillIn<T extends HTMLElement>(): [(el: T | null) => void, string] {
  const [el, setEl] = useState<T | null>(null);
  const [phase, setPhase] = useState<'wait' | 'in' | 'done'>(() =>
    typeof IntersectionObserver === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'done' : 'wait');
  useEffect(() => {
    if (!el || phase !== 'wait') return;
    const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setPhase('in'); });
    seen.observe(el);
    return () => seen.disconnect();
  }, [el, phase]);
  useEffect(() => {
    if (phase !== 'in') return;
    const t = setTimeout(() => setPhase('done'), FILL_MS);
    return () => clearTimeout(t);
  }, [phase]);
  return [setEl, phase === 'done' ? '' : `dots-${phase}`];
}
