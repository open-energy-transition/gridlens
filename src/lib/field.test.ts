import { describe, expect, it } from 'vitest';
import { dotAt, LABEL_GAP, LABEL_H, packField } from './field';

const GROUPS = [
  { name: 'PLEXOS', n: 709, labelW: 70 },
  { name: 'LEAP', n: 686, labelW: 60 },
  { name: 'PyPSA', n: 472, labelW: 60 },
  { name: 'PowerFactory', n: 392, labelW: 100 },
  { name: 'Calliope', n: 33, labelW: 70 },
  { name: 'Sienna', n: 7, labelW: 55 },
];

describe('packField', () => {
  for (const [w, h] of [[660, 560], [358, 460]]) {
    it(`fits every disc and its label inside ${w}×${h} without overlap`, () => {
      const { discs, step } = packField(GROUPS, w, h);
      expect(discs).toHaveLength(GROUPS.length);
      expect(step).toBeGreaterThan(1);
      for (const d of discs) {
        expect(d.x - d.r).toBeGreaterThanOrEqual(0);
        expect(d.x + d.r).toBeLessThanOrEqual(w);
        expect(d.y - d.r).toBeGreaterThanOrEqual(0);
        expect(d.y + d.r + LABEL_GAP + LABEL_H).toBeLessThanOrEqual(h);
      }
      for (const a of discs) for (const b of discs) {
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r);
      }
    });
  }

  it('gives every tool the same dot density, so disc area follows the number of projects', () => {
    const { discs, step } = packField(GROUPS, 660, 560);
    const big = discs.find((d) => d.name === 'PLEXOS')!;
    const small = discs.find((d) => d.name === 'Sienna')!;
    expect(big.r).toBeGreaterThan(small.r * 5);
    // The last dot of a disc stays inside its radius.
    const last = dotAt(big.n - 1, step);
    expect(Math.hypot(last.x, last.y)).toBeLessThanOrEqual(big.r);
  });

  it('returns nothing for an empty catalogue or a box with no size', () => {
    expect(packField([], 600, 400).discs).toEqual([]);
    expect(packField(GROUPS, 0, 0).discs).toEqual([]);
  });
});
