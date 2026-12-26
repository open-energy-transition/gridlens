import { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { CatalogueRecord } from '../types';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import { useChart } from '../lib/chartFilters';
import { matcher, single, valuesOf } from '../lib/multi';
import { useUrlState } from '../lib/urlState';
import { IMPACT_INFO, IMPACT_ORDER, projectImpact, rankProjects, type Impact } from '../lib/impact';
import { orgGroup, orgGroupLabel } from '../lib/orgTypes';
import { DECISION_INFO, DECISION_TYPES, decisionsOf } from '../lib/insights';
import { slug } from '../lib/router';
import Link from '../components/common/Link';
import { filtersToSearch } from '../lib/filterParams';
import { ESTIMATED_YEAR, projectDate } from '../lib/dates';
import { useGrowList } from '../lib/growList';

/** Impact as dot size, as in the overview's field: the larger the dot, the closer to a real grid decision. */
const IMPACT_DOT: Record<Impact, string> = { high: 'h-2.5 w-2.5', medium: 'h-[7px] w-[7px]', low: 'h-1 w-1' };
const PAGE = 6;

function ImpactMark({ impact }: { impact: Impact }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-400" title={IMPACT_INFO[impact].description}>
      <span className="flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true"><span className={`rounded-full bg-ink-200 ${IMPACT_DOT[impact]}`} /></span>
      {IMPACT_INFO[impact].label}
    </span>
  );
}

export function ProjectRow({ r }: { r: CatalogueRecord }) {
  const text = r.summary.trim() || r.use_case.trim();
  const where = r.geo_scope === 'national'
    ? r.country_label
    : `${r.geo_scope === 'global' ? 'Global' : r.region_label || (r.countries.length > 1 ? r.countries.slice(0, 4).join(', ') : 'Multi-country')} study`;
  return (
    <li className="-mx-3 grid gap-2 px-3 py-4 transition-colors hover:bg-ink-900/70 sm:grid-cols-[1fr_auto] sm:gap-6">
      <div className="min-w-0">
        <p className="text-ink-50">
          {r.organizations.map((o, k) => (
            <span key={o.name}>
              {k > 0 && <span className="text-ink-500"> · </span>}
              {o.name}
              {o.role !== 'direct_user' && <span className="text-ink-500"> ({o.role.replace(/_/g, ' ')})</span>}
            </span>
          ))}
        </p>
        <p className="mt-1 text-xs text-ink-500">
          {[<span key="d" className={r.year ? '' : 'italic text-ink-500'} title={r.year_estimated ? ESTIMATED_YEAR : undefined}>{projectDate(r)}</span>, <Link key="t" href={`/tools/${slug(r.tool_name)}`} className="text-ink-300 hover:text-ink-50">{r.tool_name}</Link>,
            <span key="w" title={r.countries.join(', ')}>{where}</span>, orgGroupLabel(orgGroup(r)),
            r.decision_basis !== 'documented' ? 'decision inferred' : null]
            .filter(Boolean)
            .map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}
        </p>
        {text && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-300">{text}</p>}
      </div>
      <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
        <ImpactMark impact={projectImpact(r)} />
        {r.sources[0]?.link && (
          <a href={r.sources[0].archive || r.sources[0].link.trim()} target="_blank" rel="noreferrer" className="source-link text-xs">
            Source <ArrowUpRight size={12} />
          </a>
        )}
      </div>
    </li>
  );
}

/**
 * The grid decisions the tools support, one decision type at a time, highest impact first.
 * With a country filter, that country's own studies come before multi-country and global ones.
 */
export default function GridDecisions() {
  // The tabs are the shared grid-decision filter, so a tab is kept in the link and applies to the other charts.
  const { filters, setFilters, records: all } = useChart('decisions', ['decision']);
  // With one country chosen, its own studies come first.
  const country = single(filters.country);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    // A tab counts the projects it lists: those informing the decision as their primary or second one.
    for (const r of all) for (const d of decisionsOf(r)) m.set(d, (m.get(d) ?? 0) + 1);
    return m;
  }, [all]);
  const types = DECISION_TYPES.filter((d) => counts.get(d));
  const chosen = valuesOf(filters.decision);
  const records = useMemo(() => all.filter((r) => decisionsOf(r).some(matcher(filters.decision))), [all, filters.decision]);
  const type = chosen.length === 1 ? chosen[0] : 'All';
  // "Show more" adds rows under the last one read; the page does not scroll past them.
  const { listRef: growRef, anchor: growAnchor } = useGrowList<HTMLUListElement>();
  const [shownParam, setShownParam] = useUrlState('decisions_n', String(PAGE), { anchor: (v) => growAnchor(Number(v) > shown) });
  const shown = Math.max(PAGE, Number(shownParam) || PAGE);
  const setShown = (f: (n: number) => number) => setShownParam(String(f(shown)));
  const pick = (id: string) => { setFilters({ ...filters, decision: id === 'All' || (chosen.length === 1 && chosen[0] === id) ? 'All' : id }); setShownParam(String(PAGE)); };
  const ranked = useMemo(() => rankProjects(records, country), [records, country]);

  const tab = (id: string, label: string, n: number) => (
    <button key={id} type="button" role="tab" aria-selected={id === 'All' ? !chosen.length : chosen.includes(id)} onClick={() => pick(id)}
      className={`shrink-0 rounded-full px-3 py-1.5 text-sm transition-colors ${(id === 'All' ? !chosen.length : chosen.includes(id)) ? 'bg-ink-50 text-ink-950' : 'text-ink-400 hover:bg-ink-800/70 hover:text-ink-100'}`}>
      {label} <span className="tabular ml-1 text-xs opacity-70">{n.toLocaleString('en')}{id === 'All' ? ' projects' : ''}</span>
    </button>
  );

  return (
    <ChartCard
      id="decisions"
      years
      title="Grid decisions by type"
      description="Used or commissioned by a grid operator, utility, regulator or ministry; most consequential first."
    >
      {all.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div role="tablist" aria-label="Decision type" className="-mx-1 flex flex-wrap gap-1 px-1 pb-1">
            {tab('All', 'All decisions', all.length)}
            {types.map((d) => tab(d, DECISION_INFO[d]?.short ?? d, counts.get(d)!))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-ink-800/80 pb-3">
            <p className="text-sm text-ink-400">{type !== 'All' ? DECISION_INFO[type]?.description : chosen.length ? `${chosen.length} kinds of decision, highest impact first.` : 'All projects, highest impact first.'}</p>
            <div className="flex gap-4">{IMPACT_ORDER.map((i) => <ImpactMark key={i} impact={i} />)}</div>
          </div>
          <ul ref={growRef} className="divide-y divide-ink-800/80">
            {ranked.slice(0, shown).map((r) => <ProjectRow key={`${r.project_id}-${r.tool_name}`} r={r} />)}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {shown < ranked.length && (
              <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className="h-9 rounded-full border border-ink-700 px-4 text-xs text-ink-300 hover:text-ink-50">
                Show more ({(ranked.length - shown).toLocaleString('en')} left)
              </button>
            )}
            <Link href={`/projects${filtersToSearch(filters)}`}
              className="flex h-9 items-center rounded-full px-4 text-xs text-ink-400 hover:text-ink-50">
              Open in the project table
            </Link>
          </div>
        </>
      )}
    </ChartCard>
  );
}
