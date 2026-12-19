import { useRef, useState } from 'react';
import { CHART_AXIS, CHART_GRID } from '../../lib/colors';
import { packLabels } from '../../lib/labels';

export interface ToolLine {
  tool: string;
  counts: number[];
  color: string;
  /** Proprietary tools are drawn dashed, open-source tools solid. */
  dashed: boolean;
}

const LABEL_GAP = 14;
/** Width of the strokes that tie a moved label to its line. */
const LEADER = 12;

/** Round axis maximum and 4 even steps (e.g. 0, 25, 50, 75, 100). */
function axis(max: number): number[] {
  const raw = Math.max(1, max) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

/** One line per tool over the years; hovering or tapping a year lists every tool's count. */
export default function YearLines({ years, lines, unit = '', height = 224 }: { years: number[]; lines: ToolLine[]; unit?: string; height?: number }) {
  // Grows with the number of lines so every end label has its own row.
  const H = Math.max(height, (lines.length + 1) * LABEL_GAP);
  const many = lines.length > 10;
  const fmt = (n: number) => `${Math.round(n).toLocaleString('en')}${unit}`;
  const [hover, setHover] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const ticks = axis(Math.max(0, ...lines.flatMap((l) => l.counts)));
  const top = ticks[4];
  const x = (i: number) => (years.length === 1 ? 50 : (100 * i) / (years.length - 1));
  const y = (n: number) => H - (H * n) / top;
  // Where each line ends, and its label: as close to that as the other labels allow, never outside the chart.
  const ends = lines.map((l) => y(l.counts.at(-1) ?? 0));
  const labels = packLabels(ends, LABEL_GAP / 2, H - LABEL_GAP / 2, LABEL_GAP);
  const shown = hover === null ? [] : [...lines].sort((a, b) => b.counts[hover] - a.counts[hover]);

  return (
    <div className="flex gap-2" onMouseLeave={() => setHover(null)}>
      <div className="relative w-8 shrink-0 text-right" style={{ height: H }}>
        {ticks.map((t) => (
          <span key={t} className="tabular absolute right-0 -translate-y-1/2 text-[10px] text-ink-500" style={{ top: y(t) }}>{fmt(t)}</span>
        ))}
      </div>
      <div ref={plot} className="relative min-w-0 flex-1">
        <svg className="block w-full overflow-visible" style={{ height: H }} viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" role="img"
          aria-label={`Projects per year by tool, ${years[0]}–${years.at(-1)}`}>
          {ticks.map((t) => <line key={t} x1={0} x2={100} y1={y(t)} y2={y(t)} stroke={CHART_GRID} vectorEffect="non-scaling-stroke" />)}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke={CHART_AXIS} vectorEffect="non-scaling-stroke" />}
          {lines.map((l) => (
            <polyline key={l.tool} fill="none" stroke={l.color} strokeWidth={2} strokeDasharray={l.dashed ? '5 4' : undefined}
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={l.counts.map((n, i) => `${x(i)},${y(n)}`).join(' ')} />
          ))}
        </svg>
        {/* A dot on every counted year while the lines are few enough to tell apart; with many lines only the hovered year. */}
        {lines.length <= 8 && lines.map((l) => l.counts.map((n, i) => (
          <span key={`${l.tool}-${i}`} className="pointer-events-none absolute h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${x(i)}%`, top: y(n), background: l.color }} />
        )))}
        {hover !== null && lines.map((l) => (
          <span key={l.tool} className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${x(hover)}%`, top: y(l.counts[hover]), background: l.color }} />
        ))}
        <div className="absolute inset-0 flex" style={{ height: H }}>
          {years.map((yr, i) => (
            <button key={yr} type="button" aria-label={`${yr}: ${lines.map((l) => `${l.tool} ${fmt(l.counts[i])}`).join(', ')}`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)}
              className="h-full flex-1 outline-none" />
          ))}
        </div>
        <div className="relative mt-2 h-3">
          {years.map((yr, i) => (i % 2 === (years.length - 1) % 2 || hover === i) && (
            <span key={yr} className={`tabular absolute -translate-x-1/2 text-[10px] ${hover === i ? 'text-ink-50' : 'text-ink-500'}`} style={{ left: `${x(i)}%` }}>
              ’{String(yr).slice(2)}
            </span>
          ))}
        </div>
        {hover !== null && (
          <div className={`pointer-events-none absolute top-0 z-10 border border-ink-700 bg-ink-950/95 p-3 text-xs shadow-2xl ${many ? 'w-80' : 'w-48'}`}
            style={(plot.current?.clientWidth ?? 0) < (many ? 720 : 440)
              ? { left: 0, right: 0, width: 'auto' } // narrow chart (phones): the box spans it instead of running off the screen
              : hover >= years.length / 2 ? { right: `calc(${100 - x(hover)}% + 12px)` } : { left: `calc(${x(hover)}% + 12px)` }}>
            <p className="font-display text-lg text-ink-50">{years[hover]}</p>
            <div className={many ? 'grid grid-cols-2 gap-x-4 text-[11px]' : ''}>
            {shown.map((l) => (
              <p key={l.tool} className="flex justify-between gap-3 text-ink-300">
                <span className="flex min-w-0 items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: l.color }} /><span className="truncate">{l.tool}</span></span>
                <span className="tabular text-ink-50">{fmt(l.counts[hover])}</span>
              </p>
            ))}
            </div>
          </div>
        )}
      </div>
      <div className="relative hidden w-32 shrink-0 sm:block" style={{ height: H }}>
        {/* A label that had to move away from its line's end is tied to it by a thin stroke. */}
        <svg className="absolute left-0 top-0" width={LEADER} height={H} aria-hidden="true">
          {lines.map((l, i) => Math.abs(labels[i] - ends[i]) > 3 && (
            <line key={l.tool} x1={0} y1={ends[i]} x2={LEADER} y2={labels[i]} stroke={l.color} strokeOpacity={0.55} />
          ))}
        </svg>
        {lines.map((l, i) => (
          <span key={l.tool} className="absolute right-0 -translate-y-1/2 truncate text-[11px] leading-[14px]" style={{ left: LEADER + 4, top: labels[i], color: l.color }}>{l.tool}</span>
        ))}
      </div>
    </div>
  );
}
