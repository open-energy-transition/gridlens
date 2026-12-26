import { useCallback, useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AVAILABLE_METRICS, contributorsInWindow, CONTRIBUTORS, METRICS, type ContributorOrg, type Metric } from '../lib/contributors';
import Segmented from '../components/chart/Segmented';
import { Link, slug } from '../lib/router';
import { isOpenSource, TOOLS, toolInfo } from '../lib/tools';
import { useChart } from '../lib/chartFilters';
import { matcher, single } from '../lib/multi';
import { DEFAULT_FILTERS } from '../types';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import ToolLogo from '../components/common/ToolLogo';
import { useUrlState } from '../lib/urlState';
import { useGrowList } from '../lib/growList';
import { OPEN_SOURCE } from '../lib/colors';
import { amountRows } from '../lib/dots';
import { useRankPitch } from '../lib/rankPitch';
import { useFillIn, useWidth } from '../lib/dotHooks';
import DotBar, { DotUnit } from '../components/charts/DotBar';

const OPEN_TOOLS = TOOLS.filter((t) => t.license === 'open_source' && CONTRIBUTORS.tools[t.name]).map((t) => t.name);
const SHOWN = 12;
/** The filter panel offers only the open-source tools with code data, and their categories. */
const CHOICES = {
  toolNames: OPEN_TOOLS,
  toolCategories: [...new Set(OPEN_TOOLS.flatMap((t) => toolInfo(t)!.categories))],
};

/** The caveat shown with every contribution ranking. */
export function ContributionCaveat() {
  return (
    <p className="mt-5 border-l-2 border-ink-700 pl-3 text-xs leading-relaxed text-ink-500">
      Take these numbers as a rough guide. They only include the GitHub organizations listed here, and only people who
      name an employer on their GitHub profile. They leave out documentation, teaching, user support, funding and the
      many projects these tools build on or feed into. Every contribution to open source counts.
    </p>
  );
}

/** The contribution window follows the shared study-year slider: the last N years, or all (as far back as GitHub goes). */
export function windowMonths(period: string): number {
  return period === 'All' ? 12 * 50 : 12 * Number(period);
}

/** Organizations ranked by pull requests merged in the window; each name links to the organization. */
export function ContributorBars({ orgs, showTools, limit = SHOWN, metric = 'prs', id = 'builders', pitch }: { orgs: ContributorOrg[]; showTools?: boolean; limit?: number; metric?: Metric; id?: string; pitch?: number }) {
  const unit = METRICS.find((m) => m.id === metric)!.unit;
  // "Show all" adds rows under the last one read (the page does not scroll past them); "Show fewer" keeps the button.
  const { listRef: growRef, anchor: growAnchor } = useGrowList<HTMLOListElement>();
  const [allParam, setAllParam] = useUrlState(`${id}_all`, '', { anchor: (v) => growAnchor(v === '1') });
  const all = allParam === '1';
  const setAll = (v: boolean | ((x: boolean) => boolean)) => setAllParam((typeof v === 'function' ? v(all) : v) ? '1' : '');
  const [track, width] = useWidth<HTMLDivElement>();
  const [fillRef, fillIn] = useFillIn<HTMLOListElement>();
  const list = useCallback((el: HTMLOListElement | null) => { fillRef(el); growRef.current = el; }, [fillRef, growRef]);
  if (orgs.length === 0) return <EmptyState title="No contributions from named organizations in this period" message="Widen the time window." />;
  const shown = all ? orgs : orgs.slice(0, limit);
  const max = Math.max(1, ...orgs.map((o) => o.count));
  // One dot stands for a round number of contributions, chosen so the longest row fits (at `pitch`: the same dot
  // size and spacing as "Most adopted tools" on the overview).
  const layout = width ? amountRows(max, width, pitch) : null;
  return (
    <>
      <p className="mb-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-2 text-xs text-ink-500">
        <span className="pl-8" aria-hidden="true">Organization</span>
        {layout && <DotUnit unit={layout.unit} one={unit.replace(/s$/, '')} many={unit} color={OPEN_SOURCE} className="ml-auto sm:ml-0" />}
      </p>
      <ol ref={list} className={`group/list space-y-3 sm:space-y-1 ${fillIn}`}>
        {shown.map((o, i) => (
          <li key={o.name} title={`${o.name}: ${o.count.toLocaleString('en')} ${unit}, ${o.people} ${o.people === 1 ? 'person' : 'people'}`}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-1 transition-[opacity,background-color] hover:bg-ink-800/50 group-hover/list:opacity-50 hover:!opacity-100 sm:grid-cols-[minmax(12rem,20rem)_1fr_auto]">
            <span className="flex min-w-0 items-center gap-3 text-sm">
              <span className="tabular w-5 shrink-0 text-xs text-ink-500">{i + 1}</span>
              <span className="min-w-0">
                {o.url ? (
                  <a href={o.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink-100 underline decoration-ink-700 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500">
                    {o.name}<ArrowUpRight size={12} className="shrink-0 text-ink-500" />
                  </a>
                ) : <span className="text-ink-100">{o.name}</span>}
                {showTools && (
                  <span className="mt-0.5 flex flex-wrap gap-x-2">
                    {o.tools.map((t) => <Link key={t} href={`/tools/${slug(t)}`} className="text-[11px] text-ink-500 hover:text-ink-200">{t}</Link>)}
                  </span>
                )}
              </span>
            </span>
            <span className="tabular whitespace-nowrap text-right text-xs text-ink-400 sm:order-last sm:w-44 self-start sm:self-center">
              <span className="text-sm text-ink-100">{o.count.toLocaleString('en')}</span> {unit}<span className="hidden sm:inline"> · {o.people} {o.people === 1 ? 'person' : 'people'}</span>
            </span>
            <div ref={i === 0 ? track : undefined} className="col-span-2 min-w-0 sm:col-span-1" style={{ minHeight: layout ? layout.lines * layout.pitch : 21 }}>
              {layout && <DotBar layout={layout} index={i} label={`${o.name}: ${o.count.toLocaleString('en')} ${unit}`} parts={[{ count: o.count, color: OPEN_SOURCE }]} />}
            </div>
          </li>
        ))}
      </ol>
      {orgs.length > limit && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-4 h-9 rounded-full border border-ink-700 px-4 text-xs text-ink-300 hover:text-ink-50">
          {all ? 'Show fewer' : `Show all ${orgs.length}`}
        </button>
      )}
    </>
  );
}

/** Where the counts come from, how people are attributed to organizations, and when the data was fetched. */
export function ContributionSource({ tools }: { tools: string[] }) {
  const orgs = tools.flatMap((t) => CONTRIBUTORS.tools[t]?.githubOrgs ?? []);
  const repos = tools.reduce((n, t) => n + (CONTRIBUTORS.tools[t]?.repositories ?? 0), 0);
  const people = tools.reduce((n, t) => n + (CONTRIBUTORS.tools[t]?.contributors ?? 0), 0);
  const named = tools.reduce((n, t) => n + (CONTRIBUTORS.tools[t]?.affiliated ?? 0), 0);
  return (
    <p className="mt-3 text-xs leading-relaxed text-ink-500">
      From {repos} repositories of{' '}
      {orgs.map((o, i) => (
        <span key={o}>{i > 0 && (i === orgs.length - 1 ? ' and ' : ', ')}<a className="text-ink-300 hover:text-ink-100" href={`https://github.com/${o}`} target="_blank" rel="noreferrer">github.com/{o}</a></span>
      ))}
      . {named} of {people} contributors name an organization on their GitHub profile; GridLens counts them for it.
      Updated {CONTRIBUTORS.generated}.
    </p>
  );
}

/** Which kind of contribution to rank by. */
export function MetricSwitch({ value, onChange }: { value: Metric; onChange: (m: Metric) => void }) {
  if (AVAILABLE_METRICS.length < 2) return null;
  return <Segmented label="Count" value={value} onChange={(v) => onChange(v as Metric)} options={AVAILABLE_METRICS.map((m) => ({ id: m.id, label: m.label }))} />;
}

const PROJECT_FILTERS = ['country', 'sector', 'orgType', 'decision', 'impact', 'evidenceStrength', 'sourceGroup', 'search'] as const;

/** Every card offers the same filters; the ones about projects say nothing about who writes the code. */
export function ContributionFilterNote({ filters }: { filters: Record<(typeof PROJECT_FILTERS)[number], string> }) {
  if (!PROJECT_FILTERS.some((k) => filters[k].trim() !== DEFAULT_FILTERS[k])) return null;
  return <p className="mb-4 text-xs text-ink-500">Code contributions are not tied to projects: the country, sector, organization, decision, impact, evidence and search filters don’t change this ranking.</p>;
}

/**
 * Who builds the open-source tools: organizations ranked by their people's merged pull requests, commits, reviews
 * or issues in each tool's GitHub organizations over the period of the shared study-year slider. The tool, tool-category and
 * licence filters apply; others (country, sector…) say nothing about who writes the code.
 */
export default function Builders() {
  const { filters } = useChart('builders');
  const pitch = useRankPitch();
  const months = windowMonths(filters.period);
  const [metricParam, setMetric] = useUrlState('builders_by', 'prs');
  const metric = (AVAILABLE_METRICS.some((m) => m.id === metricParam) ? metricParam : 'prs') as Metric;
  const tools = OPEN_TOOLS.filter((t) =>
    matcher(filters.toolName)(t) &&
    (filters.toolCategory === 'All' || toolInfo(t)!.categories.some(matcher(filters.toolCategory))) &&
    filters.license !== 'proprietary');
  const key = tools.join();
  const orgs = useMemo(() => contributorsInWindow(tools, months, CONTRIBUTORS, metric), [key, months, metric]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ChartCard
      id="builders"
      data={() => orgs.map((o) => ({ organization: o.name, [metric]: o.count, people: o.people, tools: o.tools.join('; '), url: o.url }))}
      title="Who builds the open-source tools"
      description={<>Contributors by the company on their GitHub profile;{' '}
        <Link href="/about#contributions" className="text-ink-300 underline decoration-ink-700 underline-offset-2 hover:text-ink-50">how to be counted</Link>.</>}
      years
      undatedNote={false}
      choices={CHOICES}
      actions={<MetricSwitch value={metric} onChange={setMetric} />}
    >
      <ContributionFilterNote filters={filters} />
      {tools.length === 0 ? (
        <EmptyState title="No open-source tool matches these filters"
          message={single(filters.toolName) && !isOpenSource(single(filters.toolName)!) ? `${single(filters.toolName)} is proprietary: its code and contributors are not public.` : 'Change the tool or category filter.'} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            {tools.map((t) => (
              <Link key={t} href={`/tools/${slug(t)}#builders`} className="flex items-center gap-1.5 text-xs text-ink-400 hover:text-ink-50">
                <ToolLogo name={t} size={16} />{t}
              </Link>
            ))}
          </div>
          <ContributorBars orgs={orgs} showTools={tools.length > 1} metric={metric} pitch={pitch || undefined} />
          <ContributionSource tools={tools} />
        </>
      )}
      <ContributionCaveat />
    </ChartCard>
  );
}
