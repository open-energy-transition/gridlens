import type { CSSProperties } from 'react';
import { academiaTint, swatch } from '../../lib/colors';
import { circlePath, dotsOf, rowDot, unitLabel, type RowLayout } from '../../lib/dots';

/**
 * One part of a row. `faded` draws it as a solid lighter tint of its colour (`academiaTint`, the second part of a split
 * row, e.g. academia), opaque and with no edge, so it never reads as a ring on a phone.
 */
export interface DotPart { count: number; color: string; opacity?: number; faded?: boolean }

/** Dot radius as a share of the distance between dots. */
const FILL = 0.38;

/**
 * A count as a row of dots (the bar of a unit chart). The row fills column by column, so its length follows the
 * count; the parts follow each other in their own colour, and a remainder smaller than one dot's unit is a smaller dot.
 */
export default function DotBar({ parts, layout, label, index = 0 }: {
  parts: DotPart[];
  layout: RowLayout;
  /** The row in words, with its numbers. */
  label: string;
  /** Position in the list: rows fill in one after another. */
  index?: number;
}) {
  const shown = parts.filter((p) => p.count > 0);
  const total = shown.reduce((a, p) => a + p.count, 0);
  const { full, part } = dotsOf(total, layout.unit);
  const r = layout.pitch * FILL;
  const paths = shown.map(() => '');
  let k = 0;
  let upTo = shown[0]?.count ?? 0;
  for (let i = 0; i < full; i++) {
    // A dot belongs to the part its middle falls in.
    while (k < shown.length - 1 && (i + 0.5) * layout.unit >= upTo) upTo += shown[++k].count;
    const { x, y } = rowDot(i, layout);
    paths[k] += circlePath(x, y, r);
  }
  if (part > 0 && shown.length) {
    const { x, y } = rowDot(full, layout);
    const rr = r * Math.max(0.42, Math.sqrt(part));
    paths[shown.length - 1] += circlePath(x, y, rr);
  }
  const n = full + (part > 0 ? 1 : 0);
  const width = Math.ceil(n / layout.lines) * layout.pitch;
  const height = layout.lines * layout.pitch;
  return (
    <svg role="img" aria-label={label} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="dot-run block" style={{ '--i': Math.min(index, 20) } as CSSProperties}>
      {shown.map((p, i) => paths[i] && (
        <path key={i} d={paths[i]} fill={p.faded ? academiaTint(p.color) : p.color} fillOpacity={p.faded ? undefined : p.opacity} />))}
    </svg>
  );
}

/** "1 dot = 10 merged PRs", with a dot in front. */
export function DotUnit({ unit, one, many, color, className = '' }: { unit: number; one: string; many?: string; color?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-ink-400" style={color ? swatch(color) : undefined} aria-hidden="true" />
      {unitLabel(unit, one, many)}
    </span>
  );
}