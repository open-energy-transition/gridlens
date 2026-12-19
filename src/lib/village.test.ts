import { describe, expect, it } from 'vitest';
import { buildVillage, SCENE } from './village';

describe('buildVillage', () => {
  const a = buildVillage();

  it('paints the same picture every time', () => {
    expect(JSON.stringify(buildVillage())).toBe(JSON.stringify(a));
  });

  it('keeps every window inside the picture, some of them glowing', () => {
    expect(a.windows.length).toBeGreaterThan(15);
    for (const w of a.windows) {
      expect(w.x).toBeGreaterThan(0);
      expect(w.x + w.w).toBeLessThan(SCENE.w);
      expect(w.y).toBeGreaterThan(0);
      expect(w.y + w.h).toBeLessThan(SCENE.h);
    }
    const glowing = a.windows.filter((w) => w.glow > 0);
    expect(glowing.length).toBeGreaterThan(3);
    expect(glowing.length).toBeLessThan(a.windows.length);
  });

  it('keeps glowing windows clear of the trees, which are drawn in front of the houses', () => {
    for (const w of a.windows.filter((x) => x.glow > 0)) {
      expect(a.trees.some((t) => w.x > t.x - 6 && w.x < t.x + t.w + 6)).toBe(false);
    }
  });

  it('draws each star as a cluster of dots that stays in the sky', () => {
    for (const s of a.stars) {
      expect(s.dots.length).toBeGreaterThan(10);
      expect(s.y - s.r).toBeGreaterThan(0);
      for (const d of s.dots) expect(Math.hypot(d.x, d.y) + d.r).toBeLessThan(s.r * 1.2);
    }
  });

  it('joins the strokes of a layer into a few paths', () => {
    for (const layer of [a.sky, a.far, a.mound, a.mid, a.near, a.village]) {
      expect(layer.strokes.length).toBeGreaterThan(0);
      // At most colours × widths × three strengths of paint.
      expect(layer.strokes.length).toBeLessThanOrEqual(7 * 3 * 3);
    }
  });
});
