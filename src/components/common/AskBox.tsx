import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { goAsk } from '../../lib/router';
import { LOVE_QUESTION } from '../../lib/love';

const HERO_EXAMPLES = ['Which regulators use PLEXOS in Africa?', 'Who uses PyPSA in India?', 'Which tools are used for resource adequacy?', LOVE_QUESTION];

/** Question field: compact in the header (press "/" to focus), larger with examples on the overview. */
export default function AskBox({ variant }: { variant: 'header' | 'hero' }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const header = variant === 'header';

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
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask GridLens a question"
          placeholder="Ask GridLens…"
          className="peer w-52 rounded-full border border-ink-700 bg-ink-900/70 py-1.5 pl-8 pr-8 text-sm text-ink-50 placeholder:text-ink-400 transition-[width,border-color] focus:w-80 focus:border-brand-400 focus:outline-none xl:w-64" />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-ink-700 px-1.5 text-[11px] leading-4 text-ink-500 peer-focus:hidden">/</kbd>
      </form>
    );
  }
  return (
    <div className="mt-8 max-w-2xl">
      <form onSubmit={submit} role="search" className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Ask GridLens a question</span>
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question, e.g. who uses PLEXOS?"
            className="w-full rounded-xl border border-ink-700 bg-ink-900/80 py-3 pl-10 pr-3 text-ink-50 placeholder:text-ink-500 focus:border-brand-400 focus:outline-none" />
        </label>
        <button type="submit" className="rounded-xl bg-brand-500 px-5 font-medium text-ink-950 hover:bg-brand-400">Ask</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {HERO_EXAMPLES.map((x) => (
          <button key={x} type="button" onClick={() => goAsk(x)}
            className="rounded-full border border-ink-800 px-3 py-1 text-sm text-ink-400 hover:border-ink-600 hover:text-ink-100">{x}</button>
        ))}
      </div>
    </div>
  );
}
