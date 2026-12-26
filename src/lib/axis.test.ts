import { describe, expect, it } from 'vitest';
import { niceTicks, yearTick } from './axis';

describe('niceTicks', () => {
  it('ends on a round ceiling just above the data, not far above it', () => {
    expect(niceTicks(250).at(-1)).toBe(250);
    expect(niceTicks(251).at(-1)).toBe(300);
    expect(niceTicks(37)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
  });
  it('always covers the maximum with 3 to 5 steps', () => {
    for (const m of [7, 12, 37.4, 99, 100, 101, 408, 999, 1234, 8763]) {
      const t = niceTicks(m);
      expect(t[0]).toBe(0);
      expect(t.at(-1)!).toBeGreaterThanOrEqual(m);
      expect(t.length - 1).toBeGreaterThanOrEqual(3);
      expect(t.length - 1).toBeLessThanOrEqual(5);
      expect(t.at(-1)! / m).toBeLessThan(2.1);
    }
  });
});

describe('yearTick', () => {
  it('labels every year when columns are wide or few', () => {
    expect([2023, 2024, 2025, 2026].map((y, i) => yearTick(y, i, 4, 20))).toEqual(['’23', '’24', '’25', '’26']);
    expect(yearTick(2023, 0, 10, 30)).toBe('’23');
    expect(yearTick(2023, 0, 10, 50)).toBe('2023');
  });
  it('keeps every second label (ending on the last year) when narrow', () => {
    expect([2017, 2018, 2019].map((y, i) => yearTick(y, i, 10, 20))).toEqual(['', '’18', '']);
    expect(yearTick(2026, 9, 10, 20)).toBe('’26');
  });
});
