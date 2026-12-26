import { useEffect, type ReactNode } from 'react';
import { colorFor } from '../../lib/colors';
import { Link } from '../../lib/router';
import { countRows } from '../../lib/dots';
import { useFillIn, useWidth } from '../../lib/dotHooks';
import DotBar, { DotUnit } from './DotBar';

interface HorizontalBarChartProps {
  data: { name: string; count: number }[];
  colorIndex?: number;
  /** Optional element shown after each name, e.g. a licence badge. */
  badge?: (name: string) => ReactNode;
  /** Optional dot colour per row (overrides colorIndex), e.g. open source vs proprietary. */
  colorOf?: (name: string) => string;
  /** Optional in-app link per row (the whole row is clickable), e.g. the tool's profile. */
  hrefOf?: (name: string) => string | undefined;
  /** What the numbers count ("organizations"): shown above the numbers and in each row's tooltip. */
  unit?: string;
  /** What one dot is ("organization"): shown above the rows as "1 dot = 1 organization". */
  one?: string;
  /** Heading above the names ("Tool"). */
  label?: string;
  /** Show rank numbers. */
  ranked?: boolean;
  /** Optional element before each name, e.g. a logo. */
  icon?: (name: string) => ReactNode;
  /** Optional split of each row into parts (adding up to its count), drawn left to right, e.g. by sector: solid and faded dots. */
  segmentsOf?: (name: string) => { label: string; count: number; color: string; opacity?: number; faded?: boolean }[];
  /** Labels with arrows above the first row's two ends, naming its first and last part (wide screens). */
  caption?: { start: string; end: string };
  /** Told the dot spacing whenever it changes (other charts can match it). */
  onPitch?: (pitch: number) => void;
}

/**
 * Ranked rows of dots: one dot per counted thing while the longest row fits, otherwise a dot stands for a round
 * number, named above the rows. On wide screens the name sits left of the dots, as in a leaderboard; on phones the
 * name is above its dots so long names are never cut off.
 */
export default function HorizontalBarChart({ data, colorIndex = 0, badge, colorOf, hrefOf, unit = '', one = 'project', label = '', ranked = false, icon, segmentsOf, caption, onPitch }: HorizontalBarChartProps) {
  const fill = colorFor(colorIndex);
  const max = Math.max(1, ...data.map((d) => d.count));
  const [track, width] = useWidth<HTMLDivElement>();
  const [list, fillIn] = useFillIn<HTMLOListElement>();
  const layout = width ? countRows(max, width) : null;
  const pitch = layout?.pitch ?? 0;
  useEffect(() => { if (pitch) onPitch?.(pitch); }, [pitch, onPitch]);
  const tip = (d: { name: string; count: number }) =>
    `${d.name}: ${d.count} ${unit}${segmentsOf ? ` (${segmentsOf(d.name).filter((s) => s.count).map((s) => `${s.label} ${s.count}`).join(', ')})` : ''}`.trim();
  return (
    <>
    {unit && (
      <p className="mb-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-2 text-xs text-ink-500">
        <span className={ranked ? 'pl-7' : ''} aria-hidden="true">{label}</span>
        <span className="ml-auto sm:order-last" aria-hidden="true">{unit[0].toUpperCase() + unit.slice(1)}</span>
        {layout && <DotUnit unit={layout.unit} one={one} className="basis-full sm:basis-auto" />}
      </p>
    )}
    <ol ref={list} className={`group/list space-y-2 sm:space-y-0.5 ${fillIn}`}>
      {data.map((d, i) => {
        const href = hrefOf?.(d.name);
        const row = 'grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-1 transition-[opacity,background-color] duration-150 hover:bg-ink-800/50 group-hover/list:opacity-50 hover:!opacity-100 sm:grid-cols-[minmax(10rem,17rem)_1fr_3rem]';
        const inner = (
          <>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-200">
              {ranked && <span className="tabular w-5 shrink-0 text-xs text-ink-500">{i + 1}</span>}
              {icon?.(d.name)}
              <span className={href ? 'underline decoration-ink-700 underline-offset-4 group-hover/row:text-ink-50 group-hover/row:decoration-brand-500' : ''}>{d.name}</span>
              {badge?.(d.name)}
            </span>
            <span className="tabular text-right text-sm text-ink-300 sm:order-last">{d.count}</span>
            <div ref={i === 0 ? track : undefined} className="col-span-2 min-w-0 sm:col-span-1" style={{ minHeight: layout ? layout.lines * layout.pitch : 18 }}>
              {layout && (
                <div className="relative w-fit">
                  {caption && i === 0 && (
                    <div className="absolute bottom-full mb-1 hidden w-full min-w-max justify-between gap-4 whitespace-nowrap text-[11px] leading-none text-ink-400 sm:flex" aria-hidden="true">
                      <span>↓ {caption.start}</span><span>{caption.end} ↓</span>
                    </div>
                  )}
                  <DotBar layout={layout} index={i} label={tip(d)}
                    parts={segmentsOf?.(d.name) ?? [{ count: d.count, color: colorOf?.(d.name) ?? fill }]} />
                </div>
              )}
            </div>
          </>
        );
        return (
          <li key={d.name} className={caption && i === 0 ? 'sm:pt-5' : undefined} title={tip(d)}>
            {href ? <Link href={href} className={`group/row ${row}`}>{inner}</Link> : <div className={row}>{inner}</div>}
          </li>
        );
      })}
    </ol>
    </>
  );
}