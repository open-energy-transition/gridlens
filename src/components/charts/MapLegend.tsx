import { useMemo } from 'react';
import { MAP_SCALE, MAP_NO_DATA, MAP_NO_DATA_HATCH, bucketIndexFor } from '../../lib/colors';

interface MapLegendProps {
  maxValue: number;
  unitLabel?: string;
}

/**
 * A discrete, numerically-labeled choropleth legend (journal-figure style:
 * stepped color bins with real value ranges, not just vague "Low/High"
 * text). Ranges are derived by brute-force enumerating every integer value
 * from 1..maxValue through the exact same bucketIndexFor() the map itself
 * uses, so the legend is always perfectly consistent with what's rendered
 * -- it can never drift out of sync with a hand-maintained threshold list.
 */
export default function MapLegend({ maxValue, unitLabel = 'records' }: MapLegendProps) {
  const bins = useMemo(() => {
    const ranges = new Map<number, [number, number]>();
    for (let v = 1; v <= Math.max(0, Math.round(maxValue)); v++) {
      const idx = bucketIndexFor(v, maxValue);
      if (idx < 0) continue;
      const existing = ranges.get(idx);
      if (!existing) ranges.set(idx, [v, v]);
      else existing[1] = v;
    }
    return Array.from(ranges.entries())
      .map(([idx, [lo, hi]]) => ({ idx, lo, hi, color: MAP_SCALE[idx] }))
      .sort((a, b) => b.idx - a.idx); // highest bucket first, like a journal-figure ramp
  }, [maxValue]);

  return (
    <div className="flex w-full shrink-0 flex-col gap-2 pt-3 lg:w-36 lg:pt-0">
      <p className="text-xs text-ink-300">{unitLabel} per country</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
        {bins.map(({ idx, lo, hi, color }) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            <span className="tabular text-[11px] text-ink-400">{lo === hi ? lo : `${lo}\u2013${hi}`}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 lg:mt-1">
          {/* The same hatch as on the map (dark): grey with diagonal lines, so it never reads as the lowest step. */}
          <span className="h-3 w-3 shrink-0 rounded-full" style={MAP_NO_DATA_HATCH
            ? { backgroundColor: MAP_NO_DATA, backgroundImage: `repeating-linear-gradient(45deg, ${MAP_NO_DATA_HATCH} 0 1.25px, transparent 1.25px 4px)` }
            : { backgroundColor: MAP_NO_DATA, boxShadow: 'inset 0 0 0 1px var(--color-ink-600)' }} />
          <span className="text-[11px] text-ink-400">No projects</span>
        </div>
      </div>
    </div>
  );
}
