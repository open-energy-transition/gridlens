/**
 * Positions for a column of labels that each want to sit at `ys[i]` (px from the top): at least `gap` apart and
 * all inside [lo, hi]. Labels are pushed down from the top first, then back up from the bottom, so a cluster at
 * either end grows inwards instead of pushing the labels at the other end out of the chart. When the range is too
 * short for all of them, they are spread evenly over it (as close as it allows).
 */
export function packLabels(ys: number[], lo: number, hi: number, gap: number): number[] {
  const n = ys.length;
  if (!n) return [];
  const order = ys.map((y, i) => ({ y: Number.isFinite(y) ? y : hi, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  const step = Math.min(gap, n > 1 ? Math.max(0, hi - lo) / (n - 1) : gap);
  const pos = order.map((o) => o.y);
  for (let k = 0; k < n; k++) pos[k] = Math.max(pos[k], k ? pos[k - 1] + step : lo);
  for (let k = n - 1; k >= 0; k--) pos[k] = Math.min(pos[k], k < n - 1 ? pos[k + 1] - step : hi);
  const out = new Array<number>(n);
  order.forEach((o, k) => { out[o.i] = pos[k]; });
  return out;
}
