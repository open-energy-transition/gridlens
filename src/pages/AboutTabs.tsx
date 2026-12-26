import { useEffect, useRef } from 'react';
import { PAGES, type PagePath } from '../lib/router';
import Link from '../components/common/Link';

/** Tabs shared by the About pages: methodology, changelog, contact. */
export default function AboutTabs({ current }: { current: PagePath }) {
  const nav = useRef<HTMLElement>(null);
  // Phones: the row scrolls sideways; the current tab is brought into it (Brand kit is last and was off-screen).
  useEffect(() => {
    const n = nav.current;
    const a = n?.querySelector<HTMLElement>('[aria-current=page]');
    if (!n || !a || n.scrollWidth <= n.clientWidth) return;
    if (a.offsetLeft + a.offsetWidth > n.scrollLeft + n.clientWidth || a.offsetLeft < n.scrollLeft) n.scrollLeft = a.offsetLeft - 16;
  }, [current]);
  return (
    // Phones: one row that scrolls sideways inside itself (it wrapped to three lines); wider screens wrap as before.
    <nav ref={nav} aria-label="About" className="-mx-4 flex gap-x-1 overflow-x-auto border-b border-ink-800/80 px-4 pt-8 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 md:pt-10 [&::-webkit-scrollbar]:hidden">
      {PAGES.filter((p) => p.path.startsWith('/about')).map((p) => (
        <Link key={p.path} href={p.path} aria-current={current === p.path ? 'page' : undefined}
          className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 pb-3 text-sm transition-colors ${current === p.path ? 'border-ink-50 text-ink-50' : 'border-transparent text-ink-400 hover:text-ink-100'}`}>
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
