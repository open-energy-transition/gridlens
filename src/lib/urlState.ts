import { useCallback, useEffect, useState } from 'react';
import { useRoute } from './router';
import { holdPosition } from './holdScroll';

/** Reads one view setting from the address bar (?key=value). */
export function readParam(key: string, fallback: string): string {
  return new URLSearchParams(window.location.search).get(key) ?? fallback;
}

/** A query string with one view setting set; the default is left out, other parameters stay. */
export function withParam(search: string, key: string, value: string, fallback: string): string {
  const p = new URLSearchParams(search);
  if (value === fallback) p.delete(key); else p.set(key, value);
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Writes one view setting into the address bar. */
export function writeParam(key: string, value: string, fallback: string): void {
  const url = `${window.location.pathname}${withParam(window.location.search, key, value, fallback)}${window.location.hash}`;
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, '', url);
}

const CHANGE = 'gridlens:urlstate';

/**
 * A view setting kept in the URL (e.g. ?purpose_show=share), like the filters, so a copied link restores
 * exactly what the reader sees. Follows back/forward and navigation.
 * `anchor`: what to keep in place while the page re-lays out (default: the control just pressed). A "Show more"
 * button under a growing list passes its last row, so the new rows appear below it instead of the page scrolling
 * past them; undefined keeps the default, null holds nothing.
 */
export function useUrlState(key: string, fallback: string, opts?: { anchor?: (next: string) => Element | null | undefined }): [string, (v: string) => void] {
  const [value, setValue] = useState(() => readParam(key, fallback));
  const route = useRoute();
  useEffect(() => {
    const sync = () => setValue(readParam(key, fallback));
    sync();
    // Two controls bound to the same key (e.g. one slider in two cards) stay in step.
    const same = (e: Event) => { if ((e as CustomEvent<string>).detail === key) sync(); };
    window.addEventListener('popstate', sync);
    window.addEventListener(CHANGE, same);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener(CHANGE, same); };
  }, [key, fallback, route]);
  const set = useCallback((v: string) => {
    // A tab or toggle can change cards above it too (shared keys): keep the touched control in place.
    // undefined from `anchor`: the default (the pressed control); null: hold nothing.
    const a = opts?.anchor?.(v);
    if (a === undefined) holdPosition(); else if (a) holdPosition(a);
    setValue(v);
    writeParam(key, v, fallback);
    window.dispatchEvent(new CustomEvent(CHANGE, { detail: key }));
  }, [key, fallback, opts]);
  return [value, set];
}
