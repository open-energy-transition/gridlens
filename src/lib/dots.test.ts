import { describe, expect, it } from 'vitest';
import { amountRows, circlePath, columnDot, countRows, dotColumns, dotCount, dotRows, dotsOf, niceUnit, rowDot, unitLabel } from './dots';

describe('niceUnit', () => {
  it('picks the smallest of 1, 2, 5, 10, 20, 50… that is large enough', () => {
    expect([0.3, 1, 1.2, 2, 3, 5.1, 10, 23.3, 51, 480].map(niceUnit)).toEqual([1, 1, 2, 2, 5, 10, 10, 50, 100, 500]);
  });
});

describe('dotsOf', () => {
  it('splits a count into whole dots and a remainder', () => {
    expect(dotsOf(1959, 10)).toEqual({ full: 195, part: 0.9 });
    expect(dotsOf(80, 10)).toEqual({ full: 8, part: 0 });
    expect(dotsOf(7, 10)).toEqual({ full: 0, part: 0.7 });
    expect(dotCount(1959, 10)).toBe(196);
    expect(dotCount(80, 10)).toBe(8);
    expect(dotCount(7, 10)).toBe(1);
  });
});

describe('dotRows', () => {
  it('uses one dot per thing and the largest dots that fit', () => {
    expect(dotRows(5, 600, 30, [8, 6, 5])).toEqual({ unit: 1, pitch: 8, lines: 1 });
    expect(dotRows(242, 600, 30, [8, 6, 5])).toEqual({ unit: 1, pitch: 6, lines: 3 });
    expect(dotRows(763, 700, 30, [8, 6, 5])).toEqual({ unit: 1, pitch: 5, lines: 6 });
  });

  it('lets a dot stand for more when the highest count cannot fit', () => {
    const l = dotRows(5946, 600, 21, [7]);
    expect(l.unit).toBe(50);
    expect(l.pitch).toBe(7);
  });

  it('always fits the longest row in the width and height', () => {
    for (const max of [1, 9, 64, 242, 763, 1959, 5946, 40000]) {
      for (const width of [180, 340, 520, 760, 1100]) {
        for (const [h, pitches] of [[30, [8, 6, 5]], [32, [8, 6, 5, 4]], [21, [7]]] as [number, number[]][]) {
          const l = dotRows(max, width, h, pitches);
          const n = dotCount(max, l.unit);
          const last = rowDot(n - 1, l);
          expect(last.x + l.pitch / 2).toBeLessThanOrEqual(width);
          expect(l.lines * l.pitch).toBeLessThanOrEqual(h);
        }
      }
    }
  });

  it('keeps phone rows low and one dot per organization up to about 800', () => {
    expect(countRows(242, 342)).toEqual({ unit: 1, pitch: 5, lines: 4 });
    const all = countRows(763, 342);
    expect(all.unit).toBe(1);
    expect(all.lines * all.pitch).toBeLessThanOrEqual(40);
    expect(countRows(763, 648).unit).toBe(1);
    expect(amountRows(1959, 600)).toEqual({ unit: 10, pitch: 7, lines: 3 });
  });

  it('fills a row column by column', () => {
    const l = { unit: 1, pitch: 6, lines: 3 };
    expect(rowDot(0, l)).toEqual({ x: 3, y: 3 });
    expect(rowDot(2, l)).toEqual({ x: 3, y: 15 });
    expect(rowDot(3, l)).toEqual({ x: 9, y: 3 });
  });
});

describe('dotColumns', () => {
  it('fits the highest column and keeps one dot per project where it can', () => {
    for (const max of [1, 5, 62, 269, 633, 650]) {
      for (const colWidth of [20.9, 30, 68, 270]) {
        const l = dotColumns(max, colWidth, 200);
        expect(l.unit).toBe(1);
        expect(l.perRow * l.pitch).toBeLessThanOrEqual(colWidth);
        expect(Math.ceil(max / l.perRow) * l.pitch).toBeLessThanOrEqual(200);
      }
    }
  });

  it('keeps heights proportional to counts: the same grid for every column', () => {
    const l = dotColumns(633, 68, 200);
    const rows = (n: number) => Math.ceil(n / l.perRow);
    // 633 / 62 = 10.2; whole rows of dots round that a little.
    expect(rows(633) / rows(62)).toBeGreaterThan(8.5);
    expect(rows(633) / rows(62)).toBeLessThan(11);
    expect(columnDot(0, l)).toEqual({ x: l.pitch / 2, up: l.pitch / 2 });
    expect(columnDot(l.perRow, l)).toEqual({ x: l.pitch / 2, up: 1.5 * l.pitch });
  });

  it('lets a dot stand for more when a column is too narrow', () => {
    const l = dotColumns(20000, 20, 200);
    expect(l.unit).toBeGreaterThan(1);
    expect(Math.ceil(dotCount(20000, l.unit) / l.perRow) * l.pitch).toBeLessThanOrEqual(200);
  });
});

describe('labels and paths', () => {
  it('names the unit in the right number', () => {
    expect(unitLabel(1, 'organization')).toBe('1 dot = 1 organization');
    expect(unitLabel(10, 'merged PR')).toBe('1 dot = 10 merged PRs');
    expect(unitLabel(1000, 'commit')).toBe('1 dot = 1,000 commits');
  });

  it('draws a circle as two arcs', () => {
    expect(circlePath(3, 3, 2)).toBe('M1,3a2,2 0 1,0 4,0a2,2 0 1,0 -4,0');
  });
});
