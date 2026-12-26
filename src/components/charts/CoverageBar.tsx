import { UNKNOWN, UNKNOWN_STRIPE } from '../../lib/colors';

/**
 * How much of the data a chart can use: a thin bar split into entries with the information (solid) and
 * without it or outside the chart (striped, one segment each), with every count. Used under charts that leave
 * some entries out.
 */
export default function CoverageBar({ known, unknown = 0, knownLabel, unknownLabel = '', rest }: {
  known: number;
  unknown?: number;
  /** e.g. "projects with a known year" */
  knownLabel: string;
  /** e.g. "with an unknown year, not shown" */
  unknownLabel?: string;
  /** Several left-out groups instead of `unknown` (e.g. older projects and projects without a year). */
  rest?: { count: number; label: string }[];
}) {
  const parts = (rest ?? [{ count: unknown, label: unknownLabel }]).filter((p) => p.count > 0);
  const left = parts.reduce((a, p) => a + p.count, 0);
  const total = known + left;
  if (!total || !left) return null;
  const stripes = [`${UNKNOWN} 0 4px, ${UNKNOWN_STRIPE} 4px 8px`, `var(--color-ink-700) 0 2px, var(--color-ink-900) 2px 6px`];
  return (
    <div className="mt-5">
      <div className="flex h-2 gap-px overflow-hidden rounded-full" role="img" aria-label={[`${known} ${knownLabel}`, ...parts.map((p) => `${p.count} ${p.label}`)].join(', ')}>
        <span className="bg-ink-400" style={{ width: `${(100 * known) / total}%` }} />
        {parts.map((p, i) => (
          <span key={p.label} style={{ width: `${(100 * p.count) / total}%`, background: `repeating-linear-gradient(${i ? 45 : 135}deg, ${stripes[i % 2]})` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-xs">
        <span className="text-ink-300"><span className="tabular text-ink-100">{known.toLocaleString('en')}</span> {knownLabel}</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          {parts.map((p) => (
            <span key={p.label} className="text-ink-400"><span className="tabular text-ink-200">{p.count.toLocaleString('en')}</span> ({Math.round((100 * p.count) / total)}%) {p.label}</span>
          ))}
        </span>
      </div>
    </div>
  );
}
