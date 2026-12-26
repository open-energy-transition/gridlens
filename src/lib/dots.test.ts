import { describe, expect, it } from 'vitest';
import {
  amountRows, autoDots, circlePath, columnDot, countRows, DOT_RANGE, dotColumns, dotCount, dotRadius, dotRange, dotRows, dotsOf,
  HERO_RANGE, niceUnit, rowDot, unitLabel, unitLadder,
} from './dots';

const WIDE = DOT_RANGE.wide;
const PHONE = DOT_RANGE.phone;

describe('niceUnit and unitLadder', () => {
  it('picks the smallest of 1, 2, 5, 10, 20, 50… that is large enough', () => {
    expect([0.3, 1, 1.2, 2, 3, 5.1, 10, 23.3, 51, 480].map(niceUnit)).toEqual([1, 1, 2, 2, 5, 10, 10, 50, 100, 500]);
  });

  it('climbs 1, 2, 4, 5, 10, 20, 25, 50, 100 … up to the count', () => {
    expect(unitLadder(1000)).toEqual([1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]);
    expect(unitLadder(3)).toEqual([1, 2, 4, 5]);
  });

  it('uses the wide range from 420 px', () => {
    expect(dotRange(900)).toEqual({ min: 5, max: 8 });
    expect(dotRange(358)).toEqual({ min: 4, max: 6 });
    expect(dotRange(358, HERO_RANGE)).toEqual(HERO_RANGE.phone);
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

describe('autoDots', () => {
  it('keeps one dot per thing with the largest spacing in range while it fits', () => {
    expect(autoDots(5, { kind: 'rows', width: 600, height: 30 }, WIDE)).toEqual({ unit: 1, pitch: 8 });
    expect(autoDots(242, { kind: 'rows', width: 900, height: 30 }, WIDE)).toEqual({ unit: 1, pitch: 8 });
    expect(autoDots(763, { kind: 'rows', width: 700, height: 30 }, WIDE)).toMatchObject({ unit: 1 });
  });

  it('steps the unit up only when even the smallest spacing cannot fit', () => {
    const fit = autoDots(5946, { kind: 'rows', width: 600, height: 18 }, WIDE);
    expect(fit.unit).toBe(20);
    expect(fit.pitch).toBeGreaterThanOrEqual(5);
    // One step smaller (10) would not fit at the range minimum: 120 × 3 dots of room.
    expect(Math.floor(600 / 5) * Math.floor(18 / 5)).toBeLessThan(dotCount(5946, 10));
  });

  it('keeps a preferred unit while its dots fit inside the range (licence chart, 10 years)', () => {
    expect(autoDots(1629, { kind: 'columns', width: 106, height: 200 }, WIDE, 4)).toMatchObject({ unit: 4 });
    expect(autoDots(1629, { kind: 'columns', width: 28.9, height: 240 }, PHONE, 4)).toEqual({ unit: 4, pitch: 4 });
    // Without the preference the smallest unit that fits wins.
    expect(autoDots(1629, { kind: 'columns', width: 106, height: 200 }, WIDE).unit).toBe(2);
  });

  it('steps a preferred unit down when its dots would be oversized (licence chart, 2 years)', () => {
    expect(autoDots(1629, { kind: 'columns', width: 530, height: 200 }, WIDE, 4)).toEqual({ unit: 1, pitch: 8 });
    expect(autoDots(1629, { kind: 'columns', width: 170, height: 240 }, PHONE, 4)).toMatchObject({ unit: 1 });
  });

  it('steps a preferred unit up when it cannot fit', () => {
    expect(autoDots(20000, { kind: 'columns', width: 28.9, height: 240 }, PHONE, 4).unit).toBeGreaterThan(4);
  });

  it('takes any layout through its spacing per unit (hero discs)', () => {
    // Spacing falls with the square root of the dots: 4 fits the 8–12 range, 1 and 2 are too dense.
    const spacing = (unit: number) => 22 / Math.sqrt(8 / unit);
    expect(spacing(4)).toBeCloseTo(15.6, 0);
    expect(autoDots(9000, { kind: 'spacing', spacing }, HERO_RANGE.wide, 4)).toEqual({ unit: 2, pitch: 11 });
    expect(autoDots(9000, { kind: 'spacing', spacing: (u) => 6 * Math.sqrt(u / 4) }, HERO_RANGE.phone, 4)).toEqual({ unit: 4, pitch: 6 });
    expect(autoDots(9000, { kind: 'spacing', spacing: (u) => 3 * Math.sqrt(u / 4) }, HERO_RANGE.phone, 4).unit).toBe(20);
  });

  it('always fits the box, inside the range unless the unit had to grow past it', () => {
    for (const max of [1, 9, 64, 242, 763, 1629, 5946, 40000]) {
      for (const width of [28.9, 60, 180, 340, 520, 760, 1100]) {
        for (const height of [15, 24, 30, 200, 240]) {
          for (const kind of ['rows', 'columns'] as const) {
            for (const prefer of [undefined, 4]) {
              const range = dotRange(width);
              const fit = autoDots(max, { kind, width, height }, range, prefer);
              expect(fit.pitch).toBeLessThanOrEqual(range.max);
              expect(fit.pitch).toBeGreaterThanOrEqual(range.min);
              const n = dotCount(max, fit.unit);
              if (kind === 'rows') {
                const l = dotRows(max, width, height, range);
                if (l.pitch === fit.pitch && Math.floor(height / fit.pitch) >= 1) {
                  expect(l.lines * l.pitch).toBeLessThanOrEqual(Math.max(height, fit.pitch));
                  expect(rowDot(n - 1, l).x + l.pitch / 2).toBeLessThanOrEqual(Math.max(width, fit.pitch) + 0.01);
                }
              } else if (Math.floor(height / fit.pitch) >= 1 && fit.pitch <= width) {
                const l = dotColumns(max, width, height, range, prefer);
                expect(l.perRow * l.pitch).toBeLessThanOrEqual(width + 0.01);
              }
            }
          }
        }
      }
    }
  });
});

describe('rows', () => {
  it('keeps \"Most adopted tools\" at one dot per organization on wide screens and phones', () => {
    expect(countRows(242, 900)).toEqual({ unit: 1, pitch: 8, lines: 3 });
    const phone = countRows(242, 342);
    expect(phone.unit).toBe(1);
    expect(phone.pitch).toBeGreaterThanOrEqual(4);
    expect(phone.pitch).toBeLessThanOrEqual(6);
    expect(phone.pitch).toBe(6);
    expect(phone.lines * phone.pitch).toBeLessThanOrEqual(30);
  });

  it('lets a dot stand for more on a phone only when a taller row cannot keep one each', () => {
    const all = countRows(2500, 342);
    expect(all.unit).toBeGreaterThan(1);
    expect(all.lines * all.pitch).toBeLessThanOrEqual(45);
  });

  it('sizes contributions with a round unit', () => {
    const wide = amountRows(1959, 600);
    expect(wide.unit).toBe(10);
    expect(wide.lines * wide.pitch).toBeLessThanOrEqual(18);
    expect(amountRows(1959, 340).pitch).toBeLessThanOrEqual(6);
  });

  it('fills a row column by column', () => {
    const l = { unit: 1, pitch: 6, lines: 3 };
    expect(rowDot(0, l)).toEqual({ x: 3, y: 3 });
    expect(rowDot(2, l)).toEqual({ x: 3, y: 15 });
    expect(rowDot(3, l)).toEqual({ x: 9, y: 3 });
  });
});

describe('dotColumns', () => {
  it('keeps heights proportional to counts: the same grid for every column', () => {
    const l = dotColumns(633, 68, 200, WIDE);
    const rows = (n: number) => Math.ceil(dotCount(n, l.unit) / l.perRow);
    expect(rows(633) / rows(62)).toBeGreaterThan(7.5);
    expect(rows(633) / rows(62)).toBeLessThan(11.5);
    expect(Math.ceil(dotCount(633, l.unit) / l.perRow) * l.pitch).toBeLessThanOrEqual(200);
    expect(columnDot(0, l)).toEqual({ x: l.pitch / 2, up: l.pitch / 2 });
    expect(columnDot(l.perRow, l)).toEqual({ x: l.pitch / 2, up: 1.5 * l.pitch });
  });

  it('gives the licence chart 1 dot = 4 projects over 10 years and 1 dot = 1 project over 2', () => {
    expect(dotColumns(1629, 106, 200, WIDE, 4)).toMatchObject({ unit: 4 });
    expect(dotColumns(1629, 28.9, 240, PHONE, 4)).toMatchObject({ unit: 4, pitch: 4 });
    expect(dotColumns(1629, 530, 200, WIDE, 4)).toMatchObject({ unit: 1, pitch: 8 });
  });

  it('scales the radius with the spacing', () => {
    expect(dotRadius(6)).toBeCloseTo(2.28);
    expect(dotRadius(4, 0.42)).toBeCloseTo(1.68);
  });
});

describe('labels and paths', () => {
  it('names the unit in the right number', () => {
    expect(unitLabel(1, 'organization')).toBe('1 dot = 1 organization');
    expect(unitLabel(10, 'merged PR')).toBe('1 dot = 10 merged PRs');
    expect(unitLabel(1000, 'commit')).toBe('1 dot = 1,000 commits');
    expect(unitLabel(4, 'project')).toBe('1 dot = 4 projects');
  });

  it('draws a circle as two arcs', () => {
    expect(circlePath(3, 3, 2)).toBe('M1,3a2,2 0 1,0 4,0a2,2 0 1,0 -4,0');
  });
});

describe('amountRows with a shared pitch', () => {
  it('keeps the given spacing and lets the unit adapt so the longest row fits', () => {
    for (const [max, width, pitch] of [[1800, 396, 7], [1800, 297, 4.25], [90, 600, 7], [25000, 300, 4.25]] as const) {
      const l = amountRows(max, width, pitch);
      expect(l.pitch).toBe(pitch);
      expect(Math.ceil(dotCount(max, l.unit) / l.lines) * l.pitch).toBeLessThanOrEqual(width);
      expect(l.lines * l.pitch).toBeLessThanOrEqual(width >= 420 ? 18 : 15);
    }
  });
});
