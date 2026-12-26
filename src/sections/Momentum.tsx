import { useMemo } from 'react';
import { useChart } from '../lib/chartFilters';
import { openGrowth, projectsPerYear, projectsPerYearByTool } from '../lib/insights';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import { LicenceLegend } from '../components/common/AdoptionRanking';
import YearBars from '../components/charts/YearBars';
import CoverageBar from '../components/charts/CoverageBar';
import YearLines, { LineSample } from '../components/charts/YearLines';
import Segmented from '../components/chart/Segmented';
import { isOpenSource } from '../lib/tools';
import { OPEN_SOURCE, seriesColor, seriesDash } from '../lib/colors';
import { useUrlState } from '../lib/urlState';
import { isFamilyPreset, presetOf, PRESET_VALUE, resolveTools, toggleTool, type Preset } from '../lib/linePresets';
import { familyStyle, MARKERS } from '../lib/lineStyles';
import { useMedia } from '../lib/useMedia';
import { THIS_YEAR, TIMELINE_FROM, useTimelineFrom } from '../lib/timeline';
import type { CatalogueRecord, Filters } from '../types';

const LAST = THIS_YEAR - 1;
const TOP = 6;
/** The default tools are the busiest over the last two years (this one included), not over the whole timeline. */
const RECENT = 2;
const HEIGHTS: Record<string, number> = { s: 224, m: 360, l: 520 };
const QUICK = 'rounded-full border px-2.5 py-1 text-xs';
const quick = (on: boolean) => `${QUICK} ${on ? 'border-solid border-ink-300 bg-ink-800 text-ink-50' : 'border-dashed border-ink-600 text-ink-300 hover:text-ink-50'}`;
// Both charts are timelines: the study-year filter does not apply, the card's slider picks the first year instead.
const IGNORE: (keyof Filters)[] = ['period', 'undated'];

function undatedRow(records: CatalogueRecord[]) {
  return {
    year: 'unknown',
    open_source: records.filter((r) => !r.year && isOpenSource(r.tool_name)).length,
    proprietary: records.filter((r) => !r.year && !isOpenSource(r.tool_name)).length,
  };
}

/** Dated projects per year, open source stacked on proprietary, with the number of open-source projects last year. */
export default function MomentumLicence() {
  const { records } = useChart('momentum', IGNORE);
  const [from] = useTimelineFrom();
  const all = useMemo(() => projectsPerYear(records, TIMELINE_FROM, THIS_YEAR), [records]);
  const years = all.filter((y) => y.year >= from);
  const undated = records.filter((r) => !r.year).length;
  // The last complete year against five years before it; the current year is still being filled in.
  const open = useMemo(() => openGrowth(records, LAST), [records]);
  const dated = all.reduce((a, y) => a + y.open + y.proprietary, 0);
  // What the strip under the chart counts: the projects in the columns shown, those from before the first column
  // (older than the From year), and those without a year.
  const shown = years.reduce((a, y) => a + y.open + y.proprietary, 0);
  const before = records.length - undated - shown;
  // The comparison year has to be on the chart, else the clause points at a column the reader cannot see.
  const compareYear = LAST - 5;

  return (
    <ChartCard
      id="momentum"
      data={() => [...years.map((y) => ({ year: y.year, open_source: y.open, proprietary: y.proprietary })), undatedRow(records)]}
      ignore={IGNORE}
      years="from"
      title="Open source and proprietary, per year"
    >
      {dated === 0 ? (
        <EmptyState title="No dated projects for these filters" />
      ) : (
        <>
          {/* The insight as it led stats panel B (rounds 5-6): big OET-red figure with the sentence beside it (no link). */}
          <div className="mb-6 mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex min-w-0 max-w-xl flex-1 basis-[22rem] items-center gap-2.5 rounded-2xl border border-ink-700 px-3.5 pb-3.5 pt-4 sm:gap-5 sm:px-5">
              {/* Both trimmed to cap height, so the sentence centres on the digits, not on the figure's descender space.
                  Newsreader's cap-height metric is fixed (0.67 em) while its optical size draws taller figures at 48 px
                  (0.70 em, round digits 0.735 em): 0.035 em of top padding brings the box back to the digits' ink, and the
                  card's bottom padding is 2 px less so the digits sit in the middle of the card (15 px above and below). */}
              <span className="trim-serif pt-[0.035em] font-display text-5xl leading-none tabular" style={{ color: OPEN_SOURCE }}>{open.count.toLocaleString('en')}</span>
              {/* 14 px on phones keeps "open-source projects in 2025" on one line next to a three-digit figure. */}
              <span className="trim-sans min-w-0 flex-1 text-[14px] leading-snug sm:text-[15px]">
                <span className="block text-ink-300">open-source projects in {LAST}</span>
                {open.times !== null && compareYear >= from && <span className="block text-ink-100">{open.times.toFixed(1)}× as many as in {compareYear}</span>}
              </span>
            </div>
            <div className="sm:ml-auto"><LicenceLegend /></div>
          </div>
          <YearBars years={years} prefer={4} />
          <CoverageBar known={shown} knownLabel={`projects from ${from}–${THIS_YEAR}`}
            rest={[{ count: before, label: `from before ${from}, not shown` }, { count: undated, label: 'with an unknown year, not shown' }]} />
          <p className="mt-3 text-xs text-ink-500">{THIS_YEAR} is still in progress.</p>
        </>
      )}
    </ChartCard>
  );
}

/** Projects per year for each tool, as lines; the busiest tools until the reader picks others (kept in the URL). */
export function MomentumTools() {
  const { records } = useChart('momentum-tools', IGNORE);
  const [from] = useTimelineFrom();
  const years = useMemo(() => projectsPerYear(records, from, THIS_YEAR), [records, from]);
  const byTool = useMemo(() => projectsPerYearByTool(records, from, THIS_YEAR, RECENT), [records, from]);
  const [picked, setPicked] = useUrlState('momentum_tools', '');
  const [measure, setMeasure] = useUrlState('momentum_lines', 'count');
  const share = measure === 'share';
  // Height: '' = automatic (S; M for a licence preset on a phone, where ten lines need the room).
  const [sizeParam, setSize] = useUrlState('momentum_h', '');
  const phone = useMedia('(max-width: 639px)');
  const totals = years.map((y) => y.open + y.proprietary);
  const ranked = useMemo(() => byTool.map((t) => ({ tool: t.tool, open: isOpenSource(t.tool) })), [byTool]);
  const chosen = resolveTools(picked, ranked, TOP);
  const preset: Preset = presetOf(chosen, ranked, TOP);
  const family = isFamilyPreset(preset);
  const size = HEIGHTS[sizeParam] ? sizeParam : family && phone ? 'm' : 's';
  // Point markers (one shape per line) whenever the lines are few enough to mark every year: lines that cross keep
  // their identity, also where two ambers are close in lightness.
  const marked = chosen.length <= 10;
  const markerOf = (tool: string) => MARKERS[Math.max(0, chosen.indexOf(tool)) % MARKERS.length];
  // Default and custom picks: warm hues for open-source tools, cool hues for proprietary ones, each family in order
  // of projects; proprietary lines also differ by dash pattern.
  // A licence preset (one family only): a spread lightness ladder of that family, a marker and (proprietary) a dash
  // per line, see `familyStyle`.
  const style = (tool: string) => {
    const open = isOpenSource(tool);
    const i = byTool.filter((t) => isOpenSource(t.tool) === open).findIndex((t) => t.tool === tool);
    if (family) return familyStyle(i, open);
    const color = seriesColor(i, open);
    return { color, dashed: !open, dash: open ? undefined : seriesDash(i), marker: marked && chosen.includes(tool) ? markerOf(tool) : undefined };
  };
  const lines = byTool.filter((t) => chosen.includes(t.tool))
    .map((t) => ({ tool: t.tool, counts: share ? t.counts.map((n, i) => (totals[i] ? (100 * n) / totals[i] : 0)) : t.counts, ...style(t.tool) }));
  const toggle = (tool: string) => setPicked(toggleTool(picked, ranked, TOP, tool));
  const presets: { id: Preset; label: string; value: string }[] = [
    { id: 'top', label: `Top ${TOP}, ${THIS_YEAR - RECENT + 1}–${THIS_YEAR}`, value: '' },
    { id: 'open', label: 'All open source', value: PRESET_VALUE.open },
    { id: 'proprietary', label: 'All proprietary', value: PRESET_VALUE.proprietary },
    { id: 'all', label: 'All tools', value: PRESET_VALUE.all },
  ];

  return (
    <ChartCard
      id="momentum-tools"
      data={() => years.map((y, i) => ({ year: y.year, ...Object.fromEntries(byTool.map((t) => [t.tool, t.counts[i]])) }))}
      ignore={IGNORE}
      years="from"
      title={share ? 'Share of each year’s projects, by tool' : 'Projects per year, by tool'}
      actions={
        <>
          <Segmented label="Show" value={measure} onChange={setMeasure} options={[{ id: 'count', label: 'Projects' }, { id: 'share', label: 'Share %' }]} />
          <Segmented label="Height" value={size} onChange={setSize} options={[{ id: 's', label: 'S' }, { id: 'm', label: 'M' }, { id: 'l', label: 'L' }]} />
        </>
      }
    >
      {byTool.length === 0 ? (
        <EmptyState title="No dated projects for these filters" />
      ) : (
        <>
          <p className="mb-3 text-xs text-ink-500">
            {family ? `${lines.length} ${preset === 'open' ? 'open-source' : 'proprietary'} tools · one shade and marker per tool${preset === 'proprietary' ? ', and one dash pattern' : ''}` : 'solid: open source · dashed: proprietary'}
          </p>
          {/* Phones: the presets sit above the plot, so a tap redraws a chart the reader can see (the per-tool chips
              stay below it). Wider screens keep them in the chip row under the chart. */}
          <div className="mb-3 flex flex-wrap gap-1.5 sm:hidden" data-noexport role="group" aria-label="Tool presets">
            {presets.map((p) => (
              <button key={p.id} type="button" onClick={() => setPicked(p.value)} aria-pressed={preset === p.id} className={quick(preset === p.id)}>{p.label}</button>
            ))}
          </div>
          {lines.length > 0 && <YearLines years={years.map((y) => y.year)} lines={lines} unit={share ? '%' : ''} height={HEIGHTS[size] ?? HEIGHTS.s} legend={family} />}
          <div className="mt-4 flex flex-wrap gap-1.5" data-noexport role="group" aria-label="Tools shown">
            {presets.map((p) => (
              <button key={p.id} type="button" onClick={() => setPicked(p.value)} aria-pressed={preset === p.id} className={`${quick(preset === p.id)} max-sm:hidden`}>{p.label}</button>
            ))}
            <span className="mx-1 self-center text-ink-700 max-sm:hidden" aria-hidden="true">|</span>
            {byTool.map((t) => {
              const on = chosen.includes(t.tool);
              return (
                <button key={t.tool} type="button" onClick={() => toggle(t.tool)} aria-pressed={on}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${on ? 'border-ink-600 text-ink-100' : 'border-ink-800 text-ink-400 hover:text-ink-200'}`}>
                  {on ? <LineSample line={style(t.tool)} width={14} /> : <span className="h-2 w-2 rounded-full" style={{ boxShadow: 'inset 0 0 0 1px currentColor' }} />}
                  {t.tool}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-500">{THIS_YEAR} is still in progress.</p>
        </>
      )}
    </ChartCard>
  );
}
