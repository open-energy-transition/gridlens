import { useRef, useState, type PointerEvent } from 'react';
import { CHART_AXIS, CHART_GRID, PAGE, swatch } from '../../lib/colors';
import { packLabels } from '../../lib/labels';
import { niceTicks, yearTick } from '../../lib/axis';
import { useWidth } from '../../lib/dotHooks';
import { markerPath, type MarkerShape } from '../../lib/lineStyles';

export interface ToolLine {
  tool: string;
  counts: number[];
  color: string;
  /** Proprietary tools are drawn dashed, open-source tools solid. */
  dashed: boolean;
  /** The dash pattern (one per proprietary tool); default '5 4'. */
  dash?: string;
  /** A point marker on every year (one-family presets: shape tells lines of one hue apart). */
  marker?: MarkerShape;
}

/** One point marker, outlined in the card colour so overlapping markers stay apart. */
export function Marker({ shape, color, size = 9 }: { shape: MarkerShape; color: string; size?: number }) {
  const r = size * 0.4;
  const ring = shape === 'ring';
  return (
    <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="block shrink-0 overflow-visible" aria-hidden="true">
      {ring
        ? <path d={markerPath(shape, r)} fill={PAGE} stroke={color} strokeWidth={1.8} />
        : <path d={markerPath(shape, r)} fill={color} stroke={PAGE} strokeWidth={1} paintOrder="stroke" />}
    </svg>
  );
}

/** A short sample of a line (colour, dash, casing, marker): the key next to a label or in a legend chip. */
export function LineSample({ line, width = 16 }: { line: Pick<ToolLine, 'color' | 'dashed' | 'dash' | 'marker'>; width?: number }) {
  const dash = line.dashed ? line.dash ?? '5 4' : undefined;
  const w = line.marker ? Math.max(width, 22) : width;
  const h = line.marker ? 10 : 6;
  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible" aria-hidden="true">
      <line x1={0} x2={w} y1={h / 2} y2={h / 2} stroke={line.color} strokeWidth={2} strokeDasharray={dash} />
      {line.marker && (line.marker === 'ring'
        ? <path transform={`translate(${w / 2} ${h / 2})`} d={markerPath(line.marker, 3.6)} fill={PAGE} stroke={line.color} strokeWidth={1.8} />
        : <path transform={`translate(${w / 2} ${h / 2})`} d={markerPath(line.marker, 3.6)} fill={line.color} stroke={PAGE} strokeWidth={1} paintOrder="stroke" />)}
    </svg>
  );
}

const LABEL_GAP = 14;
/** Width of the strokes that tie a moved label to its line. */
const LEADER = 12;
/** How close (px) the pointer must be to a line's point for that line to be picked out. */
const PICK = 24;
const DIM = 0.16;

/**
 * One line per tool over the years; hovering or tapping a year lists every tool's count, and picks out the line
 * nearest the pointer (the others dim). Lines with a `marker` get it on every year; `legend` adds a tap-to-highlight
 * key under the chart on phones, where the end labels are hidden.
 */
export default function YearLines({ years, lines, unit = '', height = 224, legend = false }: {
  years: number[]; lines: ToolLine[]; unit?: string; height?: number; legend?: boolean;
}) {
  const markers = lines.some((l) => l.marker);
  const gap = markers ? 16 : LABEL_GAP;
  // Grows with the number of lines so every end label has its own row.
  const H = Math.max(height, (lines.length + 1) * gap);
  const many = lines.length > 10;
  const fmt = (n: number) => `${Math.round(n).toLocaleString('en')}${unit}`;
  const [hover, setHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [plot, plotW] = useWidth<HTMLDivElement>();
  const chart = useRef<HTMLDivElement>(null);
  // A key entry under the chart (phones) picks out its line; if the plot is scrolled up out of sight, bring it back.
  const pickFromKey = (tool: string) => {
    setFocus(active === tool ? null : tool);
    const top = chart.current?.getBoundingClientRect().top ?? 0;
    if (top < 64) window.scrollBy({ top: top - 72, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const ticks = niceTicks(Math.max(0, ...lines.flatMap((l) => l.counts)));
  const top = ticks.at(-1)!;
  const colW = plotW / Math.max(1, years.length);
  const x = (i: number) => (years.length === 1 ? 50 : (100 * i) / (years.length - 1));
  const y = (n: number) => H - (H * n) / top;
  // Where each line ends, and its label: as close to that as the other labels allow, never outside the chart.
  const ends = lines.map((l) => y(l.counts.at(-1) ?? 0));
  const labels = packLabels(ends, gap / 2, H - gap / 2, gap);
  const shown = hover === null ? [] : [...lines].sort((a, b) => b.counts[hover] - a.counts[hover]);
  const active = focus !== null && lines.some((l) => l.tool === focus) ? focus : null;
  const alpha = (tool: string) => (active === null || active === tool ? 1 : DIM);
  // The picked-out line is drawn last, on top of the others.
  const order = active === null ? lines : [...lines.filter((l) => l.tool !== active), ...lines.filter((l) => l.tool === active)];

  // The line whose point in year i is nearest the pointer's height (within PICK px), else none.
  const pick = (i: number, py: number) => {
    let best: string | null = null;
    let d = PICK;
    for (const l of lines) {
      const dy = Math.abs(y(l.counts[i]) - py);
      if (dy < d) { d = dy; best = l.tool; }
    }
    return best;
  };
  const onPoint = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    setHover(i);
    setFocus(pick(i, e.nativeEvent.offsetY));
  };

  return (
    <div>
    <div ref={chart} className="flex gap-2" onMouseLeave={() => { setHover(null); setFocus(null); }}>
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
          {order.map((l) => {
            const points = l.counts.map((n, i) => `${x(i)},${y(n)}`).join(' ');
            const dash = l.dashed ? l.dash ?? '5 4' : undefined;
            const w = active === l.tool ? 2.75 : 2;
            return (
              <g key={l.tool} opacity={alpha(l.tool)} style={{ transition: 'opacity 120ms' }}>
                <polyline fill="none" stroke={l.color} strokeWidth={w} strokeDasharray={dash} strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={points} />
              </g>
            );
          })}
        </svg>
        {/* Markers on every year (one-family presets); else a dot on every counted year while the lines are few
            enough to tell apart, and with many lines only on the hovered year. */}
        {markers && order.map((l) => l.counts.map((n, i) => (
          <span key={`${l.tool}-${i}`} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${x(i)}%`, top: y(n), opacity: alpha(l.tool) }}>
            <Marker shape={l.marker ?? 'circle'} color={l.color} size={hover === i ? 11 : 9} />
          </span>
        )))}
        {!markers && lines.length <= 8 && order.map((l) => l.counts.map((n, i) => (
          <span key={`${l.tool}-${i}`} className="pointer-events-none absolute h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${x(i)}%`, top: y(n), opacity: alpha(l.tool), ...swatch(l.color) }} />
        )))}
        {!markers && hover !== null && order.map((l) => (
          <span key={l.tool} className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${x(hover)}%`, top: y(l.counts[hover]), opacity: alpha(l.tool), ...swatch(l.color) }} />
        ))}
        <div className="absolute inset-0 flex" style={{ height: H }}>
          {years.map((yr, i) => (
            <button key={yr} type="button" aria-label={`${yr}: ${lines.map((l) => `${l.tool} ${fmt(l.counts[i])}`).join(', ')}`}
              onPointerMove={onPoint(i)} onPointerDown={onPoint(i)} onFocus={() => setHover(i)}
              className="h-full flex-1 touch-pan-y outline-none" />
          ))}
        </div>
        <div className="relative mt-2 h-3">
          {years.map((yr, i) => {
            const text = yearTick(yr, i, years.length, colW) || (hover === i ? `’${String(yr).slice(2)}` : '');
            return text && (
              <span key={yr} className={`tabular absolute -translate-x-1/2 text-[10px] ${hover === i ? 'text-ink-50' : 'text-ink-500'}`} style={{ left: `${x(i)}%` }}>
                {text}
              </span>
            );
          })}
        </div>
        {hover !== null && (
          <div className={`popover pointer-events-none absolute top-0 z-10 bg-ink-950/95 p-3 text-xs ${many ? 'w-80' : 'w-48'}`}
            style={plotW < (many ? 720 : 440)
              ? { left: 0, right: 0, width: 'auto' } // narrow chart (phones): the box spans it instead of running off the screen
              : hover >= years.length / 2 ? { right: `calc(${100 - x(hover)}% + 12px)` } : { left: `calc(${x(hover)}% + 12px)` }}>
            <p className="font-display text-lg text-ink-50">{years[hover]}</p>
            <div className={many ? 'grid grid-cols-2 gap-x-4 text-[11px]' : ''}>
            {shown.map((l) => (
              <p key={l.tool} className={`flex justify-between gap-3 ${active === l.tool ? 'font-semibold text-ink-50' : 'text-ink-300'}`}>
                <span className="flex min-w-0 items-center gap-1.5"><LineSample line={l} width={14} /><span className="truncate">{l.tool}</span></span>
                <span className="tabular text-ink-50">{fmt(l.counts[hover])}</span>
              </p>
            ))}
            </div>
          </div>
        )}
      </div>
      <div className={`relative hidden shrink-0 sm:block ${markers ? 'w-40' : 'w-36'}`} style={{ height: H }}>
        {/* A label that had to move away from its line's end is tied to it by a thin stroke. */}
        <svg className="absolute left-0 top-0" width={LEADER} height={H} aria-hidden="true">
          {lines.map((l, i) => Math.abs(labels[i] - ends[i]) > 3 && (
            <line key={l.tool} x1={0} y1={ends[i]} x2={LEADER} y2={labels[i]} stroke={l.color} strokeOpacity={0.8 * alpha(l.tool)} />
          ))}
        </svg>
        {/* Labels in ink with the line's own sample in front; hovering one picks out its line. */}
        {lines.map((l, i) => (
          <span key={l.tool} onMouseEnter={() => setFocus(l.tool)} onMouseLeave={() => setFocus(null)}
            className={`absolute right-0 flex -translate-y-1/2 items-center gap-1 text-[11px] leading-[14px] ${active === l.tool ? 'text-ink-50' : 'text-ink-200'}`}
            style={{ left: LEADER + 2, top: labels[i], opacity: alpha(l.tool) }}>
            <LineSample line={l} width={12} /><span className="truncate">{l.tool}</span>
          </span>
        ))}
      </div>
    </div>
    {/* Phones: no room for end labels, so a key under the chart; tapping a tool picks out its line. */}
    {legend && (
      <ul className="mt-3 grid grid-cols-2 gap-x-3 sm:hidden" aria-label="Lines">
        {lines.map((l) => (
          <li key={l.tool}>
            <button type="button" aria-pressed={active === l.tool} onClick={() => pickFromKey(l.tool)}
              className={`flex min-h-9 w-full items-center gap-2 text-left text-xs ${active === l.tool ? 'text-ink-50' : 'text-ink-300'}`}
              style={{ opacity: alpha(l.tool) === 1 ? 1 : 0.45 }}>
              <LineSample line={l} width={22} /><span className="truncate">{l.tool}</span>
            </button>
          </li>
        ))}
      </ul>
    )}
    </div>
  );
}
