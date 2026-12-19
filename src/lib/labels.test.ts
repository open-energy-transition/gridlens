import { describe, expect, it } from 'vitest';
import { packLabels } from './labels';

const GAP = 14;

function check(ys: number[], lo: number, hi: number, gap = GAP) {
  const out = packLabels(ys, lo, hi, gap);
  expect(out).toHaveLength(ys.length);
  for (const y of out) {
    expect(y).toBeGreaterThanOrEqual(lo - 1e-9);
    expect(y).toBeLessThanOrEqual(hi + 1e-9);
  }
  const sorted = [...out].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(gap - 1e-9);
  // Labels keep the order of their values.
  const byWish = ys.map((y, i) => [y, out[i]]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < byWish.length; i++) expect(byWish[i][1]).toBeGreaterThan(byWish[i - 1][1]);
  return out;
}

describe('packLabels', () => {
  it('leaves labels that already fit where they are', () => {
    expect(packLabels([10, 60, 120], 7, 200, GAP)).toEqual([10, 60, 120]);
  });

  it('keeps 20 labels inside the chart when most end near zero (the bottom) and one at the top', () => {
    const H = 20 * GAP;
    // One tool far ahead, two in the middle, 17 with next to nothing: the "All tools" view.
    const ys = [0, 90, 140, ...Array.from({ length: 17 }, (_, i) => H - (i % 4))];
    const out = check(ys, GAP / 2, H - GAP / 2);
    // The leader stays at the top instead of being pushed above the chart.
    expect(out[0]).toBe(GAP / 2);
  });

  it('keeps 20 labels inside when they cluster at the top, in the middle, or all on one value', () => {
    const H = 294;
    check(Array.from({ length: 20 }, (_, i) => i % 3), GAP / 2, H - GAP / 2);
    check(Array.from({ length: 20 }, (_, i) => 150 + (i % 5)), GAP / 2, H - GAP / 2);
    check(Array.from({ length: 20 }, () => H), GAP / 2, H - GAP / 2);
    check([...Array.from({ length: 10 }, () => 0), ...Array.from({ length: 10 }, () => H)], GAP / 2, H - GAP / 2);
  });

  it('fits exactly when the chart is just high enough, at every height the chart offers', () => {
    for (const height of [224, 360, 520]) {
      const H = Math.max(height, 20 * GAP);
      check(Array.from({ length: 20 }, (_, i) => H - i * 0.5), GAP / 2, H - GAP / 2);
    }
  });

  it('spreads the labels evenly when the range is too short for the gap', () => {
    const out = packLabels([5, 5, 5, 5, 5], 0, 20, GAP);
    expect(out).toEqual([0, 5, 10, 15, 20]);
  });

  it('returns each label at its own index, and nothing for no labels', () => {
    expect(packLabels([], 0, 100, GAP)).toEqual([]);
    expect(packLabels([100, 0], 0, 100, GAP)).toEqual([100, 0]);
    expect(packLabels([50, 50], 0, 100, GAP)).toEqual([50, 64]);
  });
});
