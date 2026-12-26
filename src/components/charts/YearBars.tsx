import { useMemo, useState, type CSSProperties } from 'react';
import { OPEN_SOURCE, PROPRIETARY, swatch } from '../../lib/colors';
import { yearTick } from '../../lib/axis';
import { circlePath, columnDot, dotColumns, dotCount, dotRadius, DOT_RANGE } from '../../lib/dots';
import { useFillIn, useWidth } from '../../lib/dotHooks';
import { DotUnit } from './DotBar';

export interface YearCount {
  year: number;
  open: number;
  proprietary: number;
}

/** Height of the tallest column of dots, px: taller on phones, where the columns are narrow. */
const PLOT = 200;
const PLOT_PHONE = 240;
/** Dot radius as a share of the distance between dots. */
const FILL = 0.42;

/**
 * A column of dots per year (open source on top of proprietary), every column packed in the same small grid so its
 * height follows its count. One dot stands for a round number of projects, picked with the dot spacing so dots keep
 * their size whatever the number of years and the width (`dotColumns`). The plot keeps one height, so changing the
 * years never moves what is below it. Hovering or tapping a year shows its numbers and dims the other years.
 */
export default function YearBars({ years, split = true, color = OPEN_SOURCE, prefer }: {
  years: YearCount[]; split?: boolean; color?: string;
  /** The unit to keep while its dots fit at a pleasant size (e.g. 4); by default the smallest that fits. */
  prefer?: number;
}) {
  // The chosen year, not its position: the columns change with the From slider.
  const [picked, setPicked] = useState<number | null>(null);
  const at = years.findIndex((y) => y.year === picked);
  const hover = at < 0 ? null : at;
  const setHover = (i: number | null) => setPicked(i === null ? null : years[i].year);
  const [column, colWidth] = useWidth<HTMLButtonElement>();
  const [plot, fillIn] = useFillIn<HTMLDivElement>();
  const max = Math.max(1, ...years.map((y) => y.open + y.proprietary));
  const h = hover === null ? null : years[hover];
  const total = h ? h.open + h.proprietary : 0;
  // Columns side by side are about as wide as the plot; phones get a taller plot and dots a little closer.
  const wide = colWidth * years.length >= 420;
  const plotH = wide ? PLOT : PLOT_PHONE;
  const layout = useMemo(
    () => (colWidth ? dotColumns(max, colWidth, plotH, wide ? DOT_RANGE.wide : DOT_RANGE.phone, prefer) : null),
    [max, colWidth, wide, plotH, prefer]);
  // Per year: one path for the proprietary dots (from the bottom) and one for the open-source dots above them.
  const columns = useMemo(() => {
    if (!layout) return [];
    const r = dotRadius(layout.pitch, FILL);
    return years.map((y) => {
      const n = dotCount(y.open + y.proprietary, layout.unit);
      const lower = split ? Math.min(n, layout.unit === 1 ? y.proprietary : Math.round(y.proprietary / layout.unit)) : 0;
      const height = Math.ceil(n / layout.perRow) * layout.pitch;
      const paths = ['', ''];
      for (let i = 0; i < n; i++) {
        const d = columnDot(i, layout);
        paths[i < lower ? 0 : 1] += circlePath(d.x, height - d.up, r);
      }
      return { width: layout.perRow * layout.pitch, height, paths };
    });
  }, [years, layout, split]);
  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <p className="mb-1 h-4 text-xs text-ink-500">{layout && <DotUnit unit={layout.unit} one="project" />}</p>
      <div ref={plot} className={`flex items-end gap-[3px] sm:gap-1.5 ${fillIn}`} style={{ height: plotH + 24 }} role="group"
        aria-label={`Projects per year, one dot per ${layout && layout.unit > 1 ? `${layout.unit} projects` : 'project'}: ${years.map((y) => `${y.year} ${y.open + y.proprietary}`).join(', ')}`}>
        {years.map((y, i) => {
          const n = y.open + y.proprietary;
          const c = columns[i];
          return (
            <button key={y.year} ref={i === 0 ? column : undefined} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)}
              aria-label={`${y.year}: ${n} projects, ${y.open} open source`}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end outline-none transition-opacity duration-150 ${hover !== null && hover !== i ? 'opacity-35' : ''}`}>
              <span className={`tabular mb-1 text-center text-[10px] text-ink-500 ${n === max ? 'block' : 'hidden sm:block'}`}>{n || ''}</span>
              {c && c.height > 0 && (
                <svg width={c.width} height={c.height} viewBox={`0 0 ${c.width} ${c.height}`} className="dot-rise block shrink-0" style={{ '--i': i } as CSSProperties} aria-hidden="true">
                  {c.paths[0] && <path d={c.paths[0]} fill={PROPRIETARY} />}
                  {c.paths[1] && <path d={c.paths[1]} fill={split ? OPEN_SOURCE : color} />}
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] sm:gap-1.5">
        {years.map((y, i) => (
          <span key={y.year} className={`tabular flex-1 text-center text-[10px] ${hover === i ? 'text-ink-50' : 'text-ink-500'}`}>
            {yearTick(y.year, i, years.length, colWidth) || (hover === i ? `’${String(y.year).slice(2)}` : '')}
          </span>
        ))}
      </div>
      {h && (
        <div className="popover pointer-events-none absolute top-0 z-10 w-44 bg-ink-950/95 p-3 text-xs"
          style={hover! >= years.length / 2
            ? { right: `calc(${(1 - hover! / years.length) * 100}% + 8px)` }
            : { left: `calc(${((hover! + 1) / years.length) * 100}% + 8px)` }}>
          <p className="font-display text-lg text-ink-50">{h.year}</p>
          <p className="mt-1 flex justify-between text-ink-300"><span>Projects</span><span className="tabular text-ink-50">{total}</span></p>
          {split && (
            <>
              <p className="flex justify-between text-ink-300"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: OPEN_SOURCE }} />Open source</span><span className="tabular">{h.open}</span></p>
              <p className="flex justify-between text-ink-300"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={swatch(PROPRIETARY)} />Proprietary</span><span className="tabular">{h.proprietary}</span></p>
              {total > 0 && <p className="mt-1 border-t border-ink-800 pt-1 text-ink-400">{Math.round((100 * h.open) / total)}% open source</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
