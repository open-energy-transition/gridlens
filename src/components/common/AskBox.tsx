import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { goAsk } from '../../lib/router';
import { useMedia } from '../../lib/useMedia';

/** Question field: compact in the header (press "/" to focus), larger on the overview. */
export default function AskBox({ variant }: { variant: 'header' | 'hero' }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const header = variant === 'header';
  // The long placeholder is cut off on phones ("who uses PL"), so they get the short one.
  const wide = useMedia('(min-width: 640px)');

  useEffect(() => {
    if (!header) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [header]);

  function submit(e: FormEvent) {
    e.preventDefault();
    goAsk(q);
    if (header) { setQ(''); input.current?.blur(); }
  }

  if (header) {
    return (
      <form onSubmit={submit} role="search" className="relative hidden md:block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask GridLens a question"
          placeholder="Ask GridLens…"
          className="peer w-52 rounded-full border border-ink-700 bg-ink-950 py-1.5 pl-8 pr-8 text-sm text-ink-50 placeholder:text-ink-400 transition-[width,border-color] focus:w-80 focus:border-ink-50 focus:outline-none xl:w-64" />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-ink-700 px-1.5 text-[11px] leading-4 text-ink-400 peer-focus:hidden">/</kbd>
      </form>
    );
  }
  return (
    <form onSubmit={submit} role="search" data-hero-ask className="mt-8 flex max-w-xl items-center gap-2.5 md:max-w-none lg:max-w-xl">
      <label className="relative flex-1">
        <span className="sr-only">Ask GridLens a question</span>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={wide ? 'Ask a question, e.g. who uses PLEXOS?' : 'e.g. who uses PLEXOS?'}
          className="h-12 w-full rounded-full border border-ink-700 bg-ink-950 pl-11 pr-4 text-ink-50 placeholder:text-ink-400 focus:border-ink-50 focus:outline-none" />
      </label>
      <button type="submit" aria-label="Ask" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-950 transition-colors hover:bg-brand-500 hover:text-white">
        <ArrowRight size={20} />
      </button>
    </form>
  );
}
