import { useMemo, useState } from 'react';
import { useChart } from '../lib/chartFilters';
import { DECISION_INFO, OTHER_DECISION, purposeMatrix } from '../lib/insights';
import { navigate, slug } from '../lib/router';
import Link from '../components/common/Link';
import { isOpenSource } from '../lib/tools';
import { CHART_TICK, INK, OPEN_SOURCE, PAGE, PROPRIETARY, UNKNOWN } from '../lib/colors';
import { LicenceLegend } from '../components/common/AdoptionRanking';
import ChartCard from '../components/chart/ChartCard';
import Segmented from '../components/chart/Segmented';
import EmptyState from '../components/common/EmptyState';
import ToolLogo from '../components/common/ToolLogo';
import { useUrlState } from '../lib/urlState';

/** Diameter in px of the largest dot in the matrix. */
const DOT = 30;

/** Which tools are used for which grid decision: a matrix of dots, each dot's area the projects per tool and purpose. */
export default function PurposeMatrix() {
  const { records } = useChart('purpose', ['decision']);
  const [mode, setMode] = useUrlState('purpose_show', 'count');
  // Hovered cell: its row and column are highlighted, everything else dims slightly.
  const [at, setAt] = useState<{ r: number; c: number } | null>(null);
  // The last column holds projects whose source names no decision: shown, in a neutral colour, so the gap is visible.
  const m = useMemo(() => purposeMatrix(records, true), [records]);
  const na = m.decisions.indexOf(OTHER_DECISION);
  // One scale for every dot, the not-specified column included, so dot sizes compare across the whole matrix.
  const max = Math.max(1, ...m.rows.flatMap((r) => r.counts));

  return (
    <ChartCard
      id="purpose"
      data={() => m.rows.map((r) => ({ tool: r.tool, projects: r.total, ...Object.fromEntries(m.decisions.map((d, j) => [DECISION_INFO[d]?.short ?? d, r.counts[j]])) }))}
      years
      title="Which tool for which decision"
      ignore={['decision']}
      actions={<Segmented label="Show" value={mode} onChange={setMode} options={[{ id: 'count', label: 'Projects' }, { id: 'share', label: '% of tool' }]} />}
    >
      <div className="mb-3"><LicenceLegend /></div>
      {m.rows.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[880px] border-collapse text-sm" onMouseLeave={() => setAt(null)}>
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-ink-950 pb-2 text-left align-bottom text-xs font-normal text-ink-400">{mode === 'share' ? '% of each tool’s projects' : 'Number of projects'}</th>
                {m.decisions.map((d, ci) => (
                  <th key={d} scope="col" className={`group relative w-[10%] px-1 pb-2 text-left align-bottom text-xs font-medium leading-tight transition-colors ${at?.c === ci ? 'text-ink-50' : ci === na ? 'italic text-ink-400' : 'text-ink-300'}`}>
                    <span tabIndex={0} className="cursor-help underline decoration-ink-600 decoration-dotted underline-offset-4 outline-none group-hover:text-ink-50 focus:text-ink-50">
                      {DECISION_INFO[d]?.short ?? d}
                    </span>
                    <span role="tooltip" className={`pointer-events-none absolute top-full z-20 popover mt-1 w-56 bg-ink-950 px-3 py-2 text-left text-xs font-normal leading-relaxed text-ink-200 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${ci >= m.decisions.length - 2 ? 'right-0' : 'left-0'}`}>
                      {DECISION_INFO[d]?.description}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.rows.map((row, ri) => (
                <tr key={row.tool} className="border-t border-ink-800/60">
                  <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-ink-950 pr-3 text-left font-normal">
                    <Link href={`/tools/${slug(row.tool)}`} className={`flex items-center gap-2 transition-colors hover:text-ink-50 ${at?.r === ri ? 'text-ink-50' : 'text-ink-200'}`}>
                      <ToolLogo name={row.tool} size={20} />
                      {row.tool}
                    </Link>
                  </th>
                  {row.counts.map((c, j) => {
                    const share = row.total ? c / row.total : 0;
                    const unknown = j === na;
                    // The dot's area follows the number, so its diameter follows the square root.
                    const size = c ? Math.max(3, DOT * Math.sqrt(mode === 'share' ? share : c / max)) : 2;
                    const label = mode === 'share' ? (c ? `${Math.round(share * 100)}%` : '') : c || '';
                    const here = at?.r === ri && at?.c === j;
                    return (
                      <td key={j} onMouseEnter={() => setAt({ r: ri, c: j })} onClick={() => navigate(`/tools/${slug(row.tool)}${window.location.search}`)}
                        title={`${row.tool} · ${DECISION_INFO[m.decisions[j]]?.short ?? m.decisions[j]}: ${c} projects (${Math.round(share * 100)}% of ${row.tool}’s)`}
                        className={`h-9 cursor-pointer px-1 transition-opacity duration-150 ${at && at.r !== ri && at.c !== j ? 'opacity-35' : ''}`}>
                        <span className="flex items-center gap-1.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center">
                            {/* Licence colour as in the other charts; the not-specified column stays neutral grey. */}
                            <span className="rounded-full" style={{
                              width: size, height: size,
                              background: !c ? UNKNOWN : unknown ? CHART_TICK : isOpenSource(row.tool) ? OPEN_SOURCE : PROPRIETARY,
                              boxShadow: here && c ? `0 0 0 2px ${PAGE}, 0 0 0 3.5px ${INK}` : undefined,
                            }} />
                          </span>
                          <span className={`tabular text-xs ${here ? 'text-ink-50' : unknown ? 'text-ink-400' : 'text-ink-200'}`}>{label}</span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 h-5 text-sm text-ink-200" aria-live="polite">
        {at && (() => {
          const row = m.rows[at.r];
          const c = row.counts[at.c];
          return <><span className="text-ink-50">{row.tool}</span> · {DECISION_INFO[m.decisions[at.c]]?.short}: <span className="tabular text-brand-300">{c}</span> projects, {Math.round((100 * c) / row.total)}% of {row.tool}’s</>;
        })()}
      </p>
      <p className="mt-1 text-xs text-ink-400">
        <span className="sm:hidden">Swipe the table sideways for more decisions. </span>
        {mode === 'share' ? 'Percentages add up to 100% per tool. ' : ''}“Not specified” counts projects whose source names the tool but not the decision.
      </p>
    </ChartCard>
  );
}
