import { useMemo } from 'react';
import { useChart } from '../lib/chartFilters';
import { openGrowth, projectsPerYear, projectsPerYearByTool } from '../lib/insights';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import { LicenceLegend } from '../components/common/AdoptionRanking';
import YearBars from '../components/charts/YearBars';
import CoverageBar from '../components/charts/CoverageBar';
import YearLines from '../components/charts/YearLines';
import Segmented from '../components/chart/Segmented';
import { isOpenSource } from '../lib/tools';
import { seriesColor } from '../lib/colors';
import { useUrlState } from '../lib/urlState';
import { joinValues, toggleValue, valuesOf } from '../lib/multi';
import { THIS_YEAR, TIMELINE_FROM, useTimelineFrom } from '../lib/timeline';
import type { CatalogueRecord, Filters } from '../types';

const LAST = THIS_YEAR - 1;
const TOP = 6;
/** The default tools are the busiest over the last two years (this one included), not over the whole timeline. */
const RECENT = 2;
const HEIGHTS: Record<string, number> = { s: 224, m: 360, l: 520 };
const QUICK = 'rounded-full border border-dashed border-ink-600 px-2.5 py-1 text-xs text-ink-300 hover:text-ink-50';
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
          <div className="mb-6 mt-5 flex flex-wrap items-end gap-x-12 gap-y-4">
            <div>
              <p className="font-display tabular text-4xl text-brand-300">{open.count.toLocaleString('en')}</p>
              <p className="mt-1 text-sm text-ink-400">
                open-source projects in {LAST}{open.times !== null && <>, {open.times.toFixed(1)}× as many as in {LAST - 5}</>}
              </p>
            </div>
            <div className="sm:ml-auto"><LicenceLegend /></div>
          </div>
          <YearBars years={years} />
          <CoverageBar known={records.length - undated} unknown={undated} knownLabel="projects with a known year" unknownLabel="with an unknown year, not shown" />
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
  const [size, setSize] = useUrlState('momentum_h', 's');
  const totals = years.map((y) => y.open + y.proprietary);
  const chosen = picked ? valuesOf(picked) : byTool.slice(0, TOP).map((t) => t.tool);
  // Warm hues for open-source tools, cool hues for proprietary ones, each family in order of projects.
  const color = (tool: string) => {
    const open = isOpenSource(tool);
    return seriesColor(byTool.filter((t) => isOpenSource(t.tool) === open).findIndex((t) => t.tool === tool), open);
  };
  const lines = byTool.filter((t) => chosen.includes(t.tool))
    .map((t) => ({ tool: t.tool, counts: share ? t.counts.map((n, i) => (totals[i] ? (100 * n) / totals[i] : 0)) : t.counts, color: color(t.tool), dashed: !isOpenSource(t.tool) }));
  const toggle = (tool: string) => {
    const next = valuesOf(toggleValue(joinValues(chosen), tool));
    const isDefault = next.length === Math.min(TOP, byTool.length) && next.every((x) => byTool.slice(0, TOP).some((t) => t.tool === x));
    setPicked(isDefault || !next.length ? '' : next.join('|'));
  };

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
          <Segmented label="Height" value={HEIGHTS[size] ? size : 's'} onChange={setSize} options={[{ id: 's', label: 'S' }, { id: 'm', label: 'M' }, { id: 'l', label: 'L' }]} />
        </>
      }
    >
      {byTool.length === 0 ? (
        <EmptyState title="No dated projects for these filters" />
      ) : (
        <>
          <p className="mb-3 text-xs text-ink-500">solid: open source · dashed: proprietary</p>
          {lines.length > 0 && <YearLines years={years.map((y) => y.year)} lines={lines} unit={share ? '%' : ''} height={HEIGHTS[size] ?? HEIGHTS.s} />}
          <div className="mt-4 flex flex-wrap gap-1.5" data-noexport>
            <button type="button" onClick={() => setPicked(byTool.map((t) => t.tool).join('|'))} className={QUICK}>All tools</button>
            <button type="button" onClick={() => setPicked('')} className={QUICK}>Top {TOP}, {THIS_YEAR - RECENT + 1}–{THIS_YEAR}</button>
            {byTool.map((t) => {
              const on = chosen.includes(t.tool);
              return (
                <button key={t.tool} type="button" onClick={() => toggle(t.tool)} aria-pressed={on}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${on ? 'border-ink-600 text-ink-100' : 'border-ink-800 text-ink-400 hover:text-ink-200'}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: on ? color(t.tool) : 'transparent', boxShadow: on ? undefined : 'inset 0 0 0 1px currentColor' }} />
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
