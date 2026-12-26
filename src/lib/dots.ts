// Layout of the unit charts: counts drawn as dots, one dot standing for a round number of things. The number
// (the unit) and the dot spacing are picked together by `autoDots`, so dots keep a pleasant size whatever the
// data, the controls and the screen width.

/** The smallest of 1, 2, 5, 10, 20, 50, … that is at least `min`. */
export function niceUnit(min: number): number {
  for (let scale = 1; ; scale *= 10) {
    for (const m of [1, 2, 5]) if (m * scale >= min) return m * scale;
  }
}

/** What one dot may stand for, smallest first: 1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1,000 … up to `upTo`. */
export function unitLadder(upTo: number): number[] {
  const units = [1, 2, 4, 5];
  for (let scale = 10; units[units.length - 1] < upTo; scale *= 10) {
    for (const m of [1, 2, 2.5, 5]) if (units[units.length - 1] < upTo) units.push(m * scale);
  }
  return units;
}

/** Acceptable distance between dot centres, px. */
export interface DotRange { min: number; max: number }

/**
 * Dot spacing ranges. Unit charts: 5–8 px on wide screens, 4–6 px on phones ("Most adopted tools" sits at 6 / 5).
 * Hero discs: dots there are sized by impact (up to 2/3 of the spacing), so the field needs more room per dot; its
 * spacing is the square-grid equivalent of the spiral (area per dot = spacing²).
 */
export const DOT_RANGE: Record<'wide' | 'phone', DotRange> = { wide: { min: 5, max: 8 }, phone: { min: 4, max: 6 } };
export const HERO_RANGE: Record<'wide' | 'phone', DotRange> = { wide: { min: 8, max: 12 }, phone: { min: 5, max: 8 } };

/** Wide-screen or phone range for a chart this many px wide. */
export function dotRange(width: number, ranges = DOT_RANGE): DotRange {
  return width >= 420 ? ranges.wide : ranges.phone;
}

/** Whole dots and the left-over share of one dot (0..1) for a count. */
export function dotsOf(count: number, unit: number): { full: number; part: number } {
  const full = Math.floor(count / unit);
  return { full, part: (count - full * unit) / unit };
}

/** Number of dots drawn for a count: the whole ones plus a smaller one for a remainder. */
export function dotCount(count: number, unit: number): number {
  const { full, part } = dotsOf(count, unit);
  return full + (part > 0 ? 1 : 0);
}

/**
 * Where the dots go. `rows`: the longest row must fit `width` × `height` (horizontal bars, filled column by column).
 * `columns`: the tallest column must fit `width` × `height` (one column per year, filled row by row from the bottom).
 * `spacing`: any other layout, given as the largest spacing at which the dots for one unit fit (the hero discs).
 */
export type DotBox =
  | { kind: 'rows' | 'columns'; width: number; height: number }
  | { kind: 'spacing'; spacing: (unit: number) => number };

export interface DotFit {
  /** What one dot stands for. */
  unit: number;
  /** Distance between dot centres, px (within the range unless even the largest unit cannot fit). */
  pitch: number;
}

const STEP = 0.25;

/** Largest spacing (on a 0.25 px grid, up to `top`) at which `n` dots fit the box; 0 if not even 1 px fits. */
function bestPitch(n: number, box: Exclude<DotBox, { kind: 'spacing' }>, top: number): number {
  for (let p = Math.floor(top / STEP) * STEP; p >= 1; p -= STEP) {
    const lines = Math.floor(box.height / p);
    if (lines < 1) continue;
    if (box.kind === 'rows') {
      if (Math.floor(box.width / p) * lines >= n) return p;
    } else if (Math.ceil(n / lines) * p <= box.width) return p;
  }
  return 0;
}

/**
 * The unit and dot spacing for counts drawn in a box. Starts at `prefer` (default: the smallest unit) and keeps it
 * while its dots fit with a spacing inside `range`; when they cannot fit even at `range.min` the unit steps up the
 * ladder, and when they would be larger than `range.max` it steps down as long as the smaller unit still fits at
 * `range.min` or more. The spacing is the largest that fits, never above `range.max`.
 */
export function autoDots(counts: number | number[], box: DotBox, range: DotRange, prefer?: number): DotFit {
  const max = Math.max(1, ...[counts].flat());
  const units = unitLadder(max);
  const cache = new Map<number, number>();
  const best = (unit: number) => {
    if (!cache.has(unit)) {
      cache.set(unit, box.kind === 'spacing' ? box.spacing(unit) : bestPitch(dotCount(max, unit), box, 4 * range.max));
    }
    return cache.get(unit)!;
  };
  let i = Math.max(0, prefer ? units.findIndex((u) => u >= prefer) : 0);
  if (i < 0) i = units.length - 1;
  if (best(units[i]) < range.min) {
    while (i < units.length - 1 && best(units[i]) < range.min) i++;
  } else {
    while (i > 0 && best(units[i]) > range.max && best(units[i - 1]) >= range.min) i--;
  }
  const unit = units[i];
  const pitch = Math.min(range.max, best(unit));
  return { unit, pitch: pitch > 0 ? pitch : range.min };
}

export interface RowLayout {
  /** What one dot stands for. */
  unit: number;
  /** Distance between dot centres, px. */
  pitch: number;
  /** Lines of dots in every row; a row fills column by column, so its length follows its count. */
  lines: number;
}

function rowLayout(max: number, width: number, fit: DotFit): RowLayout {
  const cols = Math.max(1, Math.floor(width / fit.pitch));
  return { ...fit, lines: Math.max(1, Math.ceil(dotCount(max, fit.unit) / cols)) };
}

/** Dot rows (the horizontal "bars") of at most `maxHeight` px: unit and spacing from `autoDots`. */
export function dotRows(max: number, width: number, maxHeight: number, range: DotRange = dotRange(width)): RowLayout {
  return rowLayout(max, width, autoDots(max, { kind: 'rows', width, height: maxHeight }, range));
}

/**
 * Rows that count things one by one (organizations, projects). Phones have one row under each name, so rows stay
 * low there and may grow taller only when that keeps one dot per thing smaller than it would be otherwise.
 */
export function countRows(max: number, width: number): RowLayout {
  if (width >= 420) return dotRows(max, width, 30);
  const low = dotRows(max, width, 30);
  if (low.unit === 1) return low;
  const tall = dotRows(max, width, 45);
  return tall.unit < low.unit ? tall : low;
}

/**
 * Rows for large counts (contributions): two or three lines of dots, each standing for a round number. With `pitch`
 * the spacing is fixed to it (the same dots as another chart on the page) and only the unit adapts.
 */
export function amountRows(max: number, width: number, pitch?: number): RowLayout {
  const height = width >= 420 ? 18 : 15;
  return pitch ? dotRows(max, width, height, { min: pitch, max: pitch }) : dotRows(max, width, height);
}

/** Dot radius for a spacing: `fill` of it (38 % in rows, as in "Most adopted tools"). */
export function dotRadius(pitch: number, fill = 0.38): number {
  return pitch * fill;
}

export interface ColumnLayout {
  unit: number;
  pitch: number;
  /** Dots side by side in a column; a column fills from the bottom, so its height follows its count. */
  perRow: number;
}

/**
 * Dot columns (one per year) in `colWidth` × `height`: unit and spacing from `autoDots` (optionally preferring a unit),
 * packed in the narrowest grid that fits, so the tallest column uses the height.
 */
export function dotColumns(max: number, colWidth: number, height: number, range: DotRange, prefer?: number): ColumnLayout {
  const fit = autoDots(max, { kind: 'columns', width: colWidth, height }, range, prefer);
  const lines = Math.max(1, Math.floor(height / fit.pitch));
  const perRow = Math.max(1, Math.min(Math.floor(colWidth / fit.pitch), Math.ceil(dotCount(max, fit.unit) / lines)));
  return { ...fit, perRow };
}

/** Where the i-th dot of a row sits (centre), filling top to bottom, then the next column. */
export function rowDot(i: number, l: RowLayout): { x: number; y: number } {
  return { x: (Math.floor(i / l.lines) + 0.5) * l.pitch, y: ((i % l.lines) + 0.5) * l.pitch };
}

/** Where the i-th dot of a column sits, as distances from the column's left and bottom edge. */
export function columnDot(i: number, l: ColumnLayout): { x: number; up: number } {
  return { x: ((i % l.perRow) + 0.5) * l.pitch, up: (Math.floor(i / l.perRow) + 0.5) * l.pitch };
}

const n2 = (v: number) => Math.round(v * 100) / 100;

/** SVG path data for one filled circle; many of these make one path per colour. */
export function circlePath(x: number, y: number, r: number): string {
  return `M${n2(x - r)},${n2(y)}a${n2(r)},${n2(r)} 0 1,0 ${n2(2 * r)},0a${n2(r)},${n2(r)} 0 1,0 ${n2(-2 * r)},0`;
}

/** "1 dot = 10 merged PRs": what a dot stands for, with the noun in the right number. */
export function unitLabel(unit: number, one: string, many = `${one}s`): string {
  return `1 dot = ${unit.toLocaleString('en')} ${unit === 1 ? one : many}`;
}
