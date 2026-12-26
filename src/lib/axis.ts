/**
 * Axis ticks for a count: 0 up to a round ceiling of the data maximum, in 3 to 5 even steps (e.g. 250 -> 0, 50 … 250;
 * 37 -> 0, 10 … 40). Taken from the data, not from a fixed four steps, so the plot is not half empty.
 */
export function niceTicks(max: number): number[] {
  const m = Math.max(1, max);
  // Tiny counts: one step per unit (0, 1, 2 …), no fractions.
  if (m <= 5) { const n = Math.ceil(m - 1e-9); return Array.from({ length: n + 1 }, (_, i) => i); }
  let best: { step: number; n: number } | null = null;
  for (let e = Math.floor(Math.log10(m)) - 2; e <= Math.floor(Math.log10(m)) + 1; e++) {
    for (const f of [1, 2, 2.5, 5]) {
      const step = f * 10 ** e;
      if (step < 1 && Number.isInteger(m)) continue; // counts: whole-number steps only
      const n = Math.ceil(m / step - 1e-9);
      if (n < 3 || n > 5) continue;
      if (!best || n * step < best.n * best.step) best = { step, n };
    }
  }
  const { step, n } = best ?? { step: Math.ceil(m / 4), n: 4 };
  return Array.from({ length: n + 1 }, (_, i) => +(i * step).toFixed(6));
}

/**
 * Year label under column `i` of `n`: every year when the columns are wide enough (>= 28 px) or few (<= 6),
 * otherwise every second one counted from the last; four digits from 44 px. Empty string = no label.
 */
export function yearTick(year: number, i: number, n: number, colW: number): string {
  const every = colW >= 28 || n <= 6;
  if (!every && i % 2 !== (n - 1) % 2) return '';
  return colW >= 44 ? String(year) : `’${String(year).slice(2)}`;
}
