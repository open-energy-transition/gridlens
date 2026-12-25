import { Link } from '../../lib/router';
import { LEVEL_INFO, type Coverage, type Level } from '../../lib/coverage';
import { formatDate } from '../../lib/dates';

/** The coloured disc of a coverage level. */
export function LevelDot({ level, size = 8 }: { level: Level; size?: number }) {
  // A ring, not a filled dot: filled dots mean the licence (open source / proprietary) everywhere else.
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, border: `2px solid ${LEVEL_INFO[level].color}` }} aria-hidden="true" />;
}

function titleOf(what: 'country' | 'tool', c: Coverage) {
  const info = LEVEL_INFO[c.level];
  const parts = [`${info.label} coverage. ${what === 'country' ? info.country : info.tool}`];
  if (c.organizations) parts.push(`${c.organizations} organizations checked.`);
  if (c.searched) parts.push(`Last searched ${formatDate(c.searched)}.`);
  if (c.stale) parts.push('Lowered one level: the last search is over a year old.');
  if (c.verified) parts.push(`Reviewed by ${c.verified.by} (${c.verified.affiliation}), ${formatDate(c.verified.date)}.`);
  if (c.funding.length) parts.push(`Coverage work funded by ${c.funding.map((f) => `${f.funder} (${f.year})`).join(', ')}.`);
  return parts.join(' ');
}

/** "● Gold coverage", linking to the rules on the methodology page. */
export default function CoverageBadge({ what, coverage, prefix }: { what: 'country' | 'tool'; coverage: Coverage; prefix?: string }) {
  return (
    <Link href="/about#coverage" title={titleOf(what, coverage)}
      className="inline-flex shrink-0 items-center gap-1.5 text-xs text-ink-200 hover:text-ink-50">
      <LevelDot level={coverage.level} />
      {prefix && <span className="text-ink-400">{prefix}</span>}
      {LEVEL_INFO[coverage.level].label} coverage
    </Link>
  );
}

/** The level, what the next one needs, decision-makers found (countries) and who reviewed or funded the work. */
export function CoverageDetail({ what, coverage, next, decision }: {
  what: 'country' | 'tool';
  coverage: Coverage;
  next?: string;
  decision?: { checked: number; withProjects: number };
}) {
  return (
    <div className="space-y-1 text-xs text-ink-400">
      <CoverageBadge what={what} coverage={coverage} />
      {decision && (
        <p><span className="whitespace-nowrap">Decision-makers checked <span className="tabular text-ink-200">{decision.checked}</span></span><span className="mx-1.5 text-ink-600">·</span><span className="whitespace-nowrap">with a project <span className="tabular text-ink-200">{decision.withProjects}</span></span></p>
      )}
      {coverage.verified && <p>Reviewed by {coverage.verified.by}, {coverage.verified.affiliation} ({formatDate(coverage.verified.date)})</p>}
      {coverage.funding.length > 0 && <p>Coverage work funded by {coverage.funding.map((f) => `${f.funder} (${f.year})`).join(', ')}</p>}
      {next && <p className="text-ink-500">Next level: {next}</p>}
    </div>
  );
}
