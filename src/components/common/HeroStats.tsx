import { OPEN_SOURCE, PROPRIETARY, swatch } from '../../lib/colors';
import type { HeroFacts } from '../../lib/summary';

export type { HeroFacts };

/** Newsreader's figures, lining and of equal width, so the four numbers sit on one line and align. */
const FIGURES = '[font-variant-numeric:lining-nums_tabular-nums]';
const fmt = (n: number) => n.toLocaleString('en');

/**
 * The headline figures under the intro: a panel with the four counts in a hairline grid, the tools split as a slim
 * two-colour column beside the 20. Only what GridLens tracks: the open-source growth is the first chart's headline,
 * not repeated here.
 */
export default function HeroStats({ facts, fromYear, toYear, updated }: {
  /** null while the catalogue loads: the numbers are placeholders of the same size, so nothing moves when they come. */
  facts: HeroFacts | null;
  fromYear: number; toYear: number; updated?: string;
}) {
  const f = facts ?? { projects: 0, organizations: 0, countries: 0, tools: 20, openTools: 10, open: { count: 0, times: null } };
  const wait = <span className="inline-block h-[0.75em] w-[3.5ch] animate-pulse rounded bg-ink-800" aria-label="Loading" />;
  // The first label names the window ("projects since 2017"), as the footnote does.
  const cells = [
    { value: facts ? fmt(f.projects) : wait, label: `projects since ${fromYear}` },
    { value: facts ? fmt(f.organizations) : wait, label: 'organizations' },
    { value: facts ? fmt(f.countries) : wait, label: 'countries' },
    { value: facts ? fmt(f.tools) : wait, label: 'tools' },
  ];
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-ink-700 bg-ink-950 shadow-[var(--card-shadow)]">
      <p className="border-b border-ink-700 px-5 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">GridLens tracks</p>
      {/* Columns sized by their content (the tools cell carries its split, countries is short), so no label wraps. */}
      <dl className="grid grid-cols-2 gap-px bg-ink-700 sm:grid-cols-[1.2fr_1fr_0.8fr_1.25fr]">
        {cells.map((c) => (
          <div key={c.label} className="flex min-w-0 flex-col-reverse justify-end gap-0.5 bg-ink-950 px-4 py-3 sm:px-5 lg:px-4">
            <dt className="whitespace-nowrap text-xs text-ink-500">{c.label}</dt>
            {/* Every number row is the same height, so the four labels line up; the tools split sits beside the 20. */}
            {/* Newsreader for every headline figure (as on tool pages and in the chart insight); Mono stays in tables. */}
            <dd className={`flex min-h-9 items-center gap-2.5 font-display text-[1.75rem] leading-none text-ink-50 ${FIGURES}`}>
              {/* Trimmed to cap height (`trim-serif`), so every figure and the tools split centre on the digits. */}
              <span className="trim-serif">{c.value}</span>
              {c.label === 'tools' && (
                <span className="flex items-stretch gap-2 font-sans text-[11px] leading-[12px] text-ink-400">
                  {/* A slim stacked column, open source on top, as tall as the two trimmed text lines (= the digits). */}
                  <span className="flex w-[3px] flex-col overflow-hidden rounded-full" aria-hidden="true">
                    <span style={{ height: `${(100 * f.openTools) / f.tools}%`, background: OPEN_SOURCE }} />
                    <span className="flex-1" style={swatch(PROPRIETARY)} />
                  </span>
                  <span className="trim-sans block whitespace-nowrap">
                    <span className="block">{f.openTools} open</span>
                    <span className="block">{f.tools - f.openTools} proprietary</span>
                  </span>
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-ink-700 px-5 py-2 text-[11px] text-ink-500">
        {fromYear}–{toYear}{updated && <> · updated {updated}</>}
      </p>
    </div>
  );
}
