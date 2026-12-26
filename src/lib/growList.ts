import { useCallback, useEffect, useRef } from 'react';

/**
 * For a list with a "Show more" button under it: `anchor(growing)` is the `useUrlState` anchor (the list's last row
 * while it grows, so the new rows appear below the rows already read and the page does not scroll past them; the
 * default, the pressed button, while it shrinks), and after growing the first new row takes the focus (keyboard and
 * screen-reader users continue there).
 */
export function useGrowList<T extends HTMLElement>() {
  const listRef = useRef<T>(null);
  const from = useRef<number | null>(null);
  useEffect(() => {
    const i = from.current;
    if (i === null) return;
    from.current = null;
    const el = listRef.current?.children[i] as HTMLElement | undefined;
    if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
  });
  const anchor = useCallback((growing: boolean): Element | null | undefined => {
    const l = listRef.current;
    if (!growing || !l) return undefined;
    from.current = l.children.length;
    return l.lastElementChild;
  }, []);
  return { listRef, anchor };
}
