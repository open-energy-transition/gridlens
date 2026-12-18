import { useMemo } from 'react';
import { useChart } from '../lib/chartFilters';
import { openShare, projectsPerYear, projectsPerYearByTool } from '../lib/insights';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import { LicenceLegend } from '../components/common/AdoptionRanking';
import YearBars from '../components/charts/YearBars';
import CoverageBar from '../components/charts/CoverageBar';
import YearLines from '../components/charts/YearLines';
import Segmented from '../components/chart/Segmented';
import StepSlider from '../components/chart/StepSlider';
import { isOpenSource } from '../lib/tools';
import { colorFor } from '../lib/colors';
import { useUrlState } from '../lib/urlState';
import { joinValues, toggleValue, valuesOf } from '../lib/multi';

const THIS_YEAR = new Date().getFullYear();
const FROM = THIS_YEAR - 14;
const LAST = THIS_YEAR - 1;
const TOP = 6;
/** Start years the reader can pick; the chart always runs to this year. */
const STARTS = Array.from({ length: THIS_YEAR - 3 - FROM + 1 }, (_, i) => FROM + i);
const HEIGHTS: Record<string, number> = { s: 224, m: 360, l: 520 };
const QUICK = 'rounded-full border border-dashed border-ink-700 px-2.5 py-1 text-xs text-ink-400 hover:text-ink-100';

/** Dated projects per year, open source stacked on proprietary, with the open-source share then and now. */
export default function Momentum() {
  // The chart is itself a timeline: the study-year filter does not apply.
  const { records } = useChart('momentum', ['period', 'undated']);
  const [fromParam, setFrom] = useUrlState('momentum_from', String(FROM));
  const from = STARTS.includes(Number(fromParam)) ? Number(fromParam) : FROM;
  const all = useMemo(() => projectsPerYear(records, FROM, THIS_YEAR), [records]);
  const years = all.filter((y) => y.year >= from);
  const undated = records.filter((r) => !r.year).length;
  // Compare the last complete year with five years before it; the current year is still being filled in.
  const last = all.find((y) => y.year === LAST)!;
  const base = all.find((y) => y.year === LAST - 5)!;
  const shareNow = openShare(records, LAST, LAST);
  const shareThen = openShare(records, LAST - 5, LAST - 5);
  const dated = all.reduce((a, y) => a + y.open + y.proprietary, 0);
  const byTool = useMemo(() => projectsPerYearByTool(records, from, THIS_YEAR), [records, from]);
  // Which tools get a line: the busiest ones until the reader picks others (kept in the URL).
  const [picked, setPicked] = useUrlState('momentum_tools', '');
  const [measure, setMeasure] = useUrlState('momentum_lines', 'count');
  const share = measure === 'share';
  const [size, setSize] = useUrlState('momentum_h', 's');
  const totals = years.map((y) => y.open + y.proprietary);
  const chosen = picked ? valuesOf(picked) : byTool.slice(0, TOP).map((t) => t.tool);
  const color = (tool: string) => colorFor(byTool.findIndex((t) => t.tool === tool));
  const lines = byTool.filter((t) => chosen.includes(t.tool))
    .map((t) => ({ tool: t.tool, counts: share ? t.counts.map((n, i) => (totals[i] ? (100 * n) / totals[i] : 0)) : t.counts, color: color(t.tool), dashed: !isOpenSource(t.tool) }));
  const toggle = (tool: string) => {
    const next = valuesOf(toggleValue(joinValues(chosen), tool));
    const isDefault = next.length === Math.min(TOP, byTool.length) && next.every((x) => byTool.slice(0, TOP).some((t) => t.tool === x));
    setPicked(isDefault || !next.length ? '' : next.join('|'));
  };

  return (
    <ChartCard
      id="momentum"
      data={() => [...years.map((y, i) => ({ year: y.year, open_source: y.open, proprietary: y.proprietary, ...Object.fromEntries(byTool.map((t) => [t.tool, t.counts[i]])) })), { year: 'unknown', open_source: records.filter((r) => !r.year && isOpenSource(r.tool_name)).length, proprietary: records.filter((r) => !r.year && !isOpenSource(r.tool_name)).length }]}
      ignore={['period', 'undated']}
      title="Projects per year"
      fields={['country', 'toolName', 'decision', 'impact', 'sector', 'orgType', 'toolCategory', 'evidenceStrength', 'search']}
    >
      {dated === 0 ? (
        <EmptyState title="No dated projects for these filters" />
      ) : (
        <>
          <div className="mb-6" data-noexport>
            <StepSlider steps={STARTS} value={from} onChange={(v) => setFrom(String(v))} prefix="From" label={(v) => `${v}–${THIS_YEAR}`} />
          </div>
          <div className="mb-6 flex flex-wrap items-end gap-x-12 gap-y-4">
            {shareNow !== null && (
              <div>
                <p className="font-display text-5xl text-brand-300">{Math.round(shareNow * 100)}%</p>
                <p className="mt-1 text-sm text-ink-400">
                  of {LAST}’s projects used open source
                  {shareThen !== null && <>, {shareNow >= shareThen ? 'up' : 'down'} from {Math.round(shareThen * 100)}% in {LAST - 5}</>}
                </p>
              </div>
            )}
            <div>
              <p className="font-display text-5xl text-ink-50">{last.open}</p>
              <p className="mt-1 text-sm text-ink-400">
                open-source projects in {LAST}
                {base.open > 0 && last.open !== base.open && <>, {last.open > base.open ? `${(last.open / base.open).toFixed(1)}× as many as` : 'fewer than'} in {LAST - 5}</>}
              </p>
            </div>
            <div className="sm:ml-auto"><LicenceLegend /></div>
          </div>
          <YearBars years={years} />
          <CoverageBar known={records.length - undated} unknown={undated} knownLabel="projects with a known year" unknownLabel="with an unknown year, not shown" />
          <div className="mt-10 mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">{share ? 'Share of each year’s projects, by tool' : 'Projects per year, by tool'}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-xs text-ink-500">solid: open source · dashed: proprietary</span>
              <Segmented label="Show" value={measure} onChange={setMeasure} options={[{ id: 'count', label: 'Projects' }, { id: 'share', label: 'Share %' }]} />
              <Segmented label="Height" value={HEIGHTS[size] ? size : 's'} onChange={setSize} options={[{ id: 's', label: 'S' }, { id: 'm', label: 'M' }, { id: 'l', label: 'L' }]} />
            </div>
          </div>
          {lines.length > 0 && <YearLines years={years.map((y) => y.year)} lines={lines} unit={share ? '%' : ''} height={HEIGHTS[size] ?? HEIGHTS.s} />}
          <div className="mt-4 flex flex-wrap gap-1.5" data-noexport>
            <button type="button" onClick={() => setPicked(byTool.map((t) => t.tool).join('|'))} className={QUICK}>All tools</button>
            <button type="button" onClick={() => setPicked('')} className={QUICK}>Top {TOP}</button>
            {byTool.map((t) => {
              const on = chosen.includes(t.tool);
              return (
                <button key={t.tool} type="button" onClick={() => toggle(t.tool)} aria-pressed={on}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${on ? 'border-ink-600 text-ink-100' : 'border-ink-800 text-ink-500 hover:text-ink-300'}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: on ? color(t.tool) : 'transparent', boxShadow: on ? undefined : 'inset 0 0 0 1px currentColor' }} />
                  {t.tool}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-500">
            {THIS_YEAR} is still in progress.
          </p>
        </>
      )}
    </ChartCard>
  );
}
