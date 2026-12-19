// Layout of the unit charts: counts drawn as dots, one dot standing for a fixed number of things.

/** The smallest of 1, 2, 5, 10, 20, 50, … that is at least `min`: what one dot may stand for. */
export function niceUnit(min: number): number {
  for (let scale = 1; ; scale *= 10) {
    for (const m of [1, 2, 5]) if (m * scale >= min) return m * scale;
  }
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

export interface RowLayout {
  /** What one dot stands for. */
  unit: number;
  /** Distance between dot centres, px. */
  pitch: number;
  /** Lines of dots in every row; a row fills column by column, so its length follows its count. */
  lines: number;
}

/**
 * Dot rows (the horizontal "bars"): the largest of the given dot sizes at which the highest count still fits in
 * `width` × `maxHeight` with one dot per thing; if none does, one dot stands for more at the smallest size.
 */
export function dotRows(max: number, width: number, maxHeight: number, pitches: number[]): RowLayout {
  const sizes = [...pitches].sort((a, b) => b - a);
  const room = (p: number) => ({ cols: Math.max(1, Math.floor(width / p)), lines: Math.max(1, Math.floor(maxHeight / p)) });
  for (const pitch of sizes) {
    const { cols, lines } = room(pitch);
    if (cols * lines >= max) return { unit: 1, pitch, lines: Math.max(1, Math.ceil(max / cols)) };
  }
  const pitch = sizes[sizes.length - 1];
  const { cols, lines } = room(pitch);
  const unit = niceUnit(max / (cols * lines));
  return { unit, pitch, lines: Math.max(1, Math.ceil(dotCount(max, unit) / cols)) };
}

/**
 * Rows that count things one by one (organizations, projects): up to six lines of dots. Phones have one row
 * under each name, so rows stay low there (small dots first) and only grow when one dot per thing needs it.
 */
export function countRows(max: number, width: number): RowLayout {
  if (width >= 420) return dotRows(max, width, 30, [8, 6, 5, 4]);
  const low = dotRows(max, width, 20, [6, 5, 4]);
  return low.unit === 1 ? low : dotRows(max, width, 40, [5, 4]);
}

/** Rows for large counts (contributions): three lines of larger dots, each standing for a round number. */
export function amountRows(max: number, width: number): RowLayout {
  return dotRows(max, width, 21, [7]);
}

export interface ColumnLayout {
  unit: number;
  pitch: number;
  /** Dots side by side in a column; a column fills from the bottom, so its height follows its count. */
  perRow: number;
}

/**
 * Dot columns (one per year): the largest dot size at which the highest count fits in a column of
 * `colWidth` × `height`, in the narrowest grid that does (so the tallest column uses the height).
 */
export function dotColumns(max: number, colWidth: number, height: number, maxPitch = 10, minPitch = 2): ColumnLayout {
  for (let pitch = maxPitch; pitch >= minPitch; pitch -= 0.25) {
    const perRow = Math.ceil(max / Math.max(1, Math.floor(height / pitch)));
    if (perRow * pitch <= colWidth) return { unit: 1, pitch, perRow: Math.max(1, perRow) };
  }
  const perRow = Math.max(1, Math.floor(colWidth / minPitch));
  const rows = Math.max(1, Math.floor(height / minPitch));
  return { unit: niceUnit(max / (perRow * rows)), pitch: minPitch, perRow };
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
