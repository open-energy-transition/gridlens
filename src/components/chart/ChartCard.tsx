import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CardHeading } from '../../lib/headingLevel';
import { Check, Download, ImageDown, Link2, MoreHorizontal, Search, SlidersHorizontal, X } from 'lucide-react';
import { flushSync } from 'react-dom';
import { rowsToCsv, saveFile, toCsv } from '../../lib/csv';
import type { Filters } from '../../types';
import { DEFAULT_FILTERS, type CatalogueRecord } from '../../types';
import YearSlider, { FromSlider, UndatedNote } from './YearSlider';
import { useChart, type FilterOptions } from '../../lib/chartFilters';
import { activeCount, filtersToSearch } from '../../lib/filterParams';
import { categoryLabel } from '../../lib/toolCategories';
import { PERIODS, periodStart } from '../../lib/filters';
import { orgGroupLabel, sectorLabel, SECTORS, SOURCE_GROUP_LABELS } from '../../lib/orgTypes';
import { LICENSE_LABELS } from '../../lib/tools';
import { DECISION_INFO } from '../../lib/insights';
import { IMPACT_INFO, type Impact } from '../../lib/impact';
import { MULTI, toggleValue, valuesOf } from '../../lib/multi';
import MultiSelect from './MultiSelect';
import { PAGE } from '../../lib/colors';
import { loadDetails } from '../../lib/catalogueData';
import { countryCoverage, toolCoverage } from '../../lib/coverage';
import CoverageBadge from '../common/CoverageBadge';

export type FilterKey = keyof Filters;

/** All filters, in the order the panel shows them. */
export const ALL_FIELDS: FilterKey[] = [
  'country', 'toolName', 'period', 'decision', 'impact', 'sector', 'license', 'toolCategory', 'orgType', 'evidenceStrength', 'sourceGroup', 'search',
];

interface Field { label: string; options: (o: FilterOptions) => string[]; display: (v: string) => string }

const FIELDS: Record<Exclude<FilterKey, 'search'>, Field> = {
  country: { label: 'Country', options: (o) => o.countries, display: (v) => v },
  toolName: { label: 'Tool', options: (o) => o.toolNames, display: (v) => v },
  period: { label: 'Study year', options: () => PERIODS, display: (p) => (p === 'All' ? 'All years' : `Last ${p} year${p === '1' ? '' : 's'} (${periodStart(p)}+)`) },
  undated: { label: 'Unknown year', options: () => ['include'], display: (v) => (v === 'include' ? 'Unknown years included' : 'Unknown years left out') },
  sector: { label: 'Sector', options: () => SECTORS.map((s) => s.id), display: sectorLabel },
  license: { label: 'Licence', options: () => ['open_source', 'proprietary'], display: (v) => LICENSE_LABELS[v] ?? v },
  toolCategory: { label: 'Tool category', options: (o) => o.toolCategories, display: categoryLabel },
  orgType: { label: 'Organization type', options: (o) => o.orgTypes, display: orgGroupLabel },
  evidenceStrength: { label: 'Evidence strength', options: (o) => o.evidenceStrengths, display: (v) => v },
  sourceGroup: { label: 'Evidence from', options: (o) => o.sourceGroups, display: (v) => SOURCE_GROUP_LABELS[v] ?? v},
  decision: { label: 'Grid decision', options: (o) => o.decisions, display: (v) => DECISION_INFO[v]?.short ?? v },
  impact: { label: 'Impact', options: () => ['high', 'medium', 'low'], display: (v) => IMPACT_INFO[v as Impact]?.label ?? v},
};

function chipText(key: FilterKey, value: string) {
  if (key === 'search') return `“${value}”`;
  const vs = MULTI.includes(key) ? valuesOf(value) : [value];
  return vs.map(FIELDS[key].display).join(', ');
}

/** A chip that only states something (the years shown); the removable ones are buttons with a cross. */
const CHIP_FIXED = 'flex max-w-full items-center rounded-full border border-ink-800 px-2.5 py-1 text-xs text-ink-400';

function Select({ label, value, options, display, onChange }: {
  label: string; value: string; options: string[]; display: (v: string) => string; onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-ink-400">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-ink-800 bg-ink-900 px-2.5 py-2 text-sm text-ink-200 outline-none focus:border-ink-50"
      >
        <option value="All">All</option>
        {options.map((o) => <option key={o} value={o}>{display(o)}</option>)}
      </select>
    </label>
  );
}

/**
 * Card for one chart, the same in every section: title with copy link, download image, download data and Filters top
 * right; under it the year slider and the chart's switches; then the years shown and the active filters as chips.
 * The filter panel (popover on desktop, bottom sheet on phones) offers every shared filter except those the chart
 * sets itself (`ignore`).
 */
/** For one or two picked tools or countries: how thoroughly each was searched, since results can only be as complete as that. */
function CoverageNote({ tools, countries, catalogue }: { tools: string[]; countries: string[]; catalogue: CatalogueRecord[] }) {
  if (!tools.length && !countries.length || tools.length + countries.length > 3) return null;
  const items = [
    ...tools.map((t) => ({ name: t, what: 'tool' as const, c: toolCoverage(t, catalogue) })),
    ...countries.map((n) => ({ name: n, what: 'country' as const, c: countryCoverage(n) })),
  ];
  const low = items.filter((i) => i.c.level === 'bronze').map((i) => i.name);
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
      {items.map((i) => <CoverageBadge key={i.what + i.name} what={i.what} coverage={i.c} prefix={i.name} />)}
      {low.length > 0 && <span>{low.join(', ')}: worldwide searches only</span>}
    </p>
  );
}

export default function ChartCard({ id, as, title, description, fields: offered = ALL_FIELDS, actions, plain = false, ignore = [], choices, years = false, undatedNote = true, scope, className = '', data, link, projects, children }: {
  id: string;
  /** Heading level of the title (default: from `CardHeading`, h3 on the overview). */
  as?: 'h2' | 'h3';
  /** Extra classes for the card frame (e.g. h-full to match its neighbours in a grid row). */
  className?: string;
  /** Records this card is about (e.g. one tool's projects), for the unknown-year count. */
  scope?: (r: CatalogueRecord) => boolean;
  /** With `years`: show the tick box for projects with an unknown year (off where years do not apply to the data). */
  undatedNote?: boolean;
  /** The year slider: the study period shared by every chart, or 'from' for a timeline, which picks its first year instead. */
  years?: boolean | 'from';
  /** Filters this view sets itself (a tool page's tool, a matrix's own axis): not applied, not counted, not offered. */
  ignore?: FilterKey[];
  /** Narrower choices for this chart (e.g. only the open-source tools). */
  choices?: Partial<FilterOptions>;
  title?: string;
  /** No card frame: for a page-wide filter bar around several panels. */
  plain?: boolean;
  description?: ReactNode;
  /** Filters offered: all of them, or none for a view the filters do not apply to. */
  fields?: FilterKey[];
  /** The chart's own switches, after the year slider. */
  actions?: ReactNode;
  /** The numbers behind the chart, for "Download data" (default: the projects it counts). */
  data?: () => Record<string, string | number | null | undefined>[];
  /** Path and query "Copy link" gives, for a view that is not described by the filters (default: this page with the filters). */
  link?: string;
  /** The projects "Download data" gives without `data`, when they are not the ones the filters select. */
  projects?: CatalogueRecord[];
  children: ReactNode;
}) {
  const { filters, setFilters, records, catalogue, options: all } = useChart(id, ignore);
  const options = { ...all, ...choices };
  const fields = offered.filter((k) => !ignore.includes(k));
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const moreBox = useRef<HTMLDivElement>(null);
  const contextHeading = useContext(CardHeading);
  const Heading = as ?? contextHeading;
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Filters set away from their defaults (the badge on the Filters button).
  const changed = fields.filter((k) => filters[k].trim() !== DEFAULT_FILTERS[k]).length;
  // The study period is always shown as a chip (also the default), so readers see which years they are looking at,
  // except next to this card's own year slider, which already says it; the image (no slider) still gets the chip.
  const active = fields.filter((k) => filters[k].trim() !== DEFAULT_FILTERS[k] || (k === 'period' && years === true))
    .filter((k) => !(k === 'period' && years === true && !exporting))
    // The years come first in every card, then the filters in the panel's order.
    .sort((a, b) => Number(b === 'period') - Number(a === 'period'));

  // The narrow-card overflow menu (link, image, data) closes on Escape and on a click outside it.
  useEffect(() => {
    if (!more) return;
    const off = (e: Event) => { if (!moreBox.current?.contains(e.target as Node)) setMore(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMore(false); moreBox.current?.querySelector<HTMLElement>('button')?.focus(); } };
    document.addEventListener('pointerdown', off);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); window.removeEventListener('keydown', esc); };
  }, [more]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    panel.current?.querySelector<HTMLElement>('select, input, button[aria-haspopup]')?.focus({ preventScroll: true });
    // On laptops the panel can reach below the screen: bring all of it into view.
    panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function copyLink() {
    const url = `${window.location.origin}${link ?? `${window.location.pathname}${filtersToSearch(filters)}`}#${id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link', url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const name = `gridlens-${id}`;
  async function downloadData() {
    // The project rows carry their long texts (sources, quotes, notes) only once the catalogue details are in.
    if (!data) await loadDetails().catch(() => undefined);
    saveFile(`${name}.csv`, data ? rowsToCsv(data()) : toCsv(projects ?? records));
  }
  // The card as a PNG, without its controls, with the source and the link to this view underneath.
  async function downloadImage() {
    if (!card.current) return;
    flushSync(() => setExporting(true));
    try {
      const { toPng } = await import('html-to-image');
      // A view without a frame of its own gets a margin in the image.
      const pad = plain ? 24 : 0;
      const { offsetWidth: w, offsetHeight: h } = card.current;
      const png = await toPng(card.current, {
        pixelRatio: 2, backgroundColor: PAGE,
        width: w + 2 * pad, height: h + 2 * pad,
        style: { boxSizing: 'border-box', width: `${w + 2 * pad}px`, height: `${h + 2 * pad}px`, padding: `${pad}px` },
        filter: (n) => !(n instanceof HTMLElement && n.dataset.noexport !== undefined),
      });
      const a = document.createElement('a');
      a.href = png; a.download = `${name}.png`; a.click();
    } finally {
      setExporting(false);
    }
  }

  const set = (k: FilterKey, v: string) => setFilters({ ...filters, [k]: v });
  const iconBtn = 'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-ink-700 px-2.5 text-xs font-medium text-ink-300 transition-colors hover:border-ink-400 hover:text-ink-50';

  return (
    <div ref={card} className={`@container ${plain ? '' : 'card'} ${className}`} data-exporting={exporting || undefined}>
      {/* Title left and the four buttons (copy link, image, data, filters) top right in every card; chart controls below. */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {title && <Heading className="font-display text-2xl leading-tight text-ink-50">{title}</Heading>}
          {/* A page-wide bar (tool pages): say what its buttons apply to, so they do not float alone. */}
          {!title && plain && <p className="pt-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Filters for this page</p>}
        </div>
        <div data-noexport className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Wide cards: three buttons. Narrow cards (phones): one "⋯" menu, so the title keeps at most two lines. */}
          <div className="hidden items-center gap-1.5 @md:flex sm:gap-2">
            <button type="button" onClick={copyLink} className={iconBtn} aria-label={`Copy link to ${title ?? 'this view'}`} title="Copy link to this view">
              {copied ? <Check size={15} /> : <Link2 size={15} />}
            </button>
            <button type="button" onClick={downloadImage} className={iconBtn} aria-label={`Download ${title ?? 'this view'} as an image`} title="Download image (PNG)">
              <ImageDown size={15} />
            </button>
            <button type="button" onClick={downloadData} className={iconBtn} aria-label={`Download the data of ${title ?? 'this view'}`} title="Download data (CSV)">
              <Download size={15} />
            </button>
          </div>
          <div ref={moreBox} className="relative @md:hidden">
            <button type="button" onClick={() => setMore((m) => !m)} className={iconBtn} aria-label={`Share or download ${title ?? 'this view'}`} aria-expanded={more} aria-haspopup="menu">
              {copied ? <Check size={15} /> : <MoreHorizontal size={15} />}
            </button>
            {more && (
              <div role="menu" className="popover absolute right-0 top-full z-30 mt-2 w-52 rounded-lg bg-ink-950 p-1">
                {([
                  [Link2, 'Copy link', copyLink],
                  [ImageDown, 'Download image (PNG)', downloadImage],
                  [Download, 'Download data (CSV)', downloadData],
                ] as const).map(([Icon, text, run]) => (
                  <button key={text} type="button" role="menuitem" onClick={() => { setMore(false); void run(); }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm text-ink-200 hover:bg-ink-800/70 hover:text-ink-50">
                    <Icon size={15} />{text}
                  </button>
                ))}
              </div>
            )}
          </div>
          {fields.length > 0 && <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Filters" className={`${iconBtn} relative ${changed ? 'border-ink-50 text-ink-50' : ''}`}>
            <SlidersHorizontal size={15} />
            <span className="hidden @xl:inline">Filters</span>
            {/* Never changes the button's width (on narrow cards it sits on the corner): a wider button group would wrap
                the title onto another line and push the year slider down while it is being dragged. */}
            <span className={`absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-ink-800 px-1.5 text-center text-[11px] leading-5 tabular-nums ring-2 ring-ink-950 @xl:static @xl:inline-block @xl:text-xs @xl:leading-4 @xl:ring-0 ${changed ? '' : 'invisible'}`}>{changed || 0}</span>
          </button>}
          {open && (
            <>
              <button type="button" aria-label="Close filters" onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default bg-black/30 md:bg-transparent" />
              <div
                ref={panel}
                role="dialog"
                aria-label={`Filters for ${title ?? 'this page'}`}
                className="popover fixed inset-x-0 bottom-0 z-40 max-h-[85vh] overflow-y-auto rounded-t-xl bg-ink-950 p-4 pb-6 md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-full md:mt-2 md:max-h-[calc(100vh-6rem)] md:w-[34rem] md:rounded-lg"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink-100">Filters</p>
                    <p className="text-xs text-ink-500">Apply to every chart</p>
                  </div>
                  <span className="text-xs text-ink-500"><span className="font-semibold text-ink-200">{records.length}</span> of {catalogue.length} projects</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {fields.map((k) => k === 'search' ? (
                    <label key={k} className="col-span-2 flex flex-col gap-1 text-xs font-medium text-ink-400">
                      Search
                      <span className="relative">
                        <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-500" />
                        <input
                          type="search"
                          value={filters.search}
                          onChange={(e) => set('search', e.target.value)}
                          placeholder="Search all fields…"
                          className="w-full rounded-lg border border-ink-800 bg-ink-900 py-2 pl-8 pr-2.5 text-sm text-ink-200 outline-none focus:border-ink-50"
                        />
                      </span>
                    </label>
                  ) : (
                    MULTI.includes(k)
                      ? <MultiSelect key={k} label={FIELDS[k].label} value={filters[k]} options={FIELDS[k].options(options)} display={FIELDS[k].display} onChange={(v) => set(k, v)} />
                      : <Select key={k} label={FIELDS[k].label} value={filters[k]} options={FIELDS[k].options(options)} display={FIELDS[k].display} onChange={(v) => set(k, v)} />
                  ))}
                </div>
                {fields.includes('period') && undatedNote && <UndatedNote id={id} ignore={ignore} scope={scope} className="mt-3" />}
                <div className="sticky -bottom-6 -mx-4 mt-4 flex justify-end gap-2 border-t border-ink-800 bg-ink-950 px-4 pb-1 pt-3 md:static md:mx-0 md:border-0 md:p-0">
                  {activeCount(filters) > 0 && (
                    <button type="button" onClick={() => setFilters({ ...DEFAULT_FILTERS, ...Object.fromEntries(ignore.map((k) => [k, filters[k]])) })} className="rounded-full border border-ink-700 px-4 py-2 text-sm text-ink-300 hover:text-ink-100">Clear all</button>
                  )}
                  <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-ink-50 px-4 py-2 text-sm font-medium text-ink-950 hover:bg-ink-300">Done</button>
                </div>
              </div>
            </>
          )}
        </div>
        </div>
        {/* Always the first row under the title, so the year slider is in the same spot in every card. */}
        {(actions || years) && (
          <div data-noexport className="-my-1 flex flex-wrap items-center gap-x-7">
            {/* A fixed line height, so the slider is at the same height whatever stands next to it. */}
            {years && <div className="flex h-11 items-center">{years === 'from' ? <FromSlider /> : <YearSlider id={id} />}</div>}
            {actions}
          </div>
        )}
      </div>
      {active.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {active.flatMap((k) => filters[k] === DEFAULT_FILTERS[k] || !MULTI.includes(k) ? [k] : valuesOf(filters[k]).map((v) => `${k}=${v}`)).map((c) => {
            // A multi-value filter shows one chip per value; its cross removes just that value.
            const [k, v] = c.includes('=') ? (c.split(/=(.*)/s) as [FilterKey, string]) : [c as FilterKey, undefined];
            if (v !== undefined) {
              return (
                <button key={c} type="button" onClick={() => set(k, toggleValue(filters[k], v))}
                  className="flex max-w-full items-center gap-1 rounded-full border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs text-ink-200 hover:border-ink-600"
                  aria-label={`Remove filter ${FIELDS[k as Exclude<FilterKey, 'search'>].display(v)}`}>
                  <span className="truncate">{FIELDS[k as Exclude<FilterKey, 'search'>].display(v)}</span>
                  <X size={12} className="shrink-0" />
                </button>
              );
            }
            return filters[k] === DEFAULT_FILTERS[k] ? (
            <span key={k} className={CHIP_FIXED}>{chipText(k, filters[k])}</span>
          ) : (
            <button
              key={k}
              type="button"
              onClick={() => set(k, DEFAULT_FILTERS[k])}
              className="flex max-w-full items-center gap-1 rounded-full border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs text-ink-200 hover:border-ink-600"
              aria-label={`Remove filter ${chipText(k, filters[k])}`}
            >
              <span className="truncate">{chipText(k, filters[k])}</span>
              <X size={12} className="shrink-0" />
            </button>
          );
          })}
        </div>
      )}
      <CoverageNote tools={ignore.includes('toolName') ? [] : valuesOf(filters.toolName)} countries={ignore.includes('country') ? [] : valuesOf(filters.country)} catalogue={catalogue} />
      {years === true && undatedNote && <div data-noexport><UndatedNote id={id} ignore={ignore} scope={scope} /></div>}
      {/* The chart's note sits directly above it, with the card's full width on phones. */}
      {description && <p className="mb-4 max-w-2xl text-sm leading-relaxed text-ink-400">{description}</p>}
      {children}
      {exporting && <p className="mt-5 text-xs text-ink-500">GridLens · {window.location.host}{window.location.pathname}{window.location.search}</p>}
    </div>
  );
}
