/**
 * Line styles for a chart that draws one licence family only (the "All open source" / "All proprietary" presets of
 * the per-tool time series). Ten lines in one hue cannot rest on colour: each line gets a step of a lightness ladder
 * (well spread, every step >= 3:1 on the dark card #1c1c1c), its own point marker and, for proprietary lines (dashed
 * already means proprietary), its own dash pattern. Open-source lines stay solid so "solid = open source" still holds.
 */

/** OET Red family, OKLCH hue 22, lightness 0.58 -> 0.94 (contrast on #1c1c1c 3.6 -> 14.1). */
export const RED_LADDER = ['#df1e39', '#ec3646', '#f74c55', '#fd6468', '#fd7f7e', '#fd9693', '#feaba7', '#fdbfbc', '#fdd2d0', '#fee4e2'];
/** Amber family, OKLCH hue 78, lightness 0.58 -> 0.94 (contrast on #1c1c1c 3.9 -> 14.3). */
export const AMBER_LADDER = ['#a17003', '#af7b0c', '#bf860b', '#ce9113', '#db9e29', '#e5ac4a', '#eeba65', '#f7c97f', '#fed89d', '#ffe8c5'];

/**
 * Ladder step per rank: neighbours in the ranking (whose lines tend to run close together) sit 3-8 steps apart, and
 * the busiest tool gets a mid step near the licence colour.
 */
export const LADDER_ORDER = [3, 8, 0, 5, 9, 2, 6, 1, 7, 4];

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'triangleDown' | 'plus' | 'cross' | 'star' | 'ring' | 'bowtie';
export const MARKERS: MarkerShape[] = ['circle', 'square', 'triangle', 'diamond', 'triangleDown', 'plus', 'cross', 'star', 'ring', 'bowtie'];

/** Dash patterns for ten proprietary lines (in px at stroke width 2), all different in rhythm. */
export const FAMILY_DASHES = ['6 3', '1.5 3', '8 3 2 3', '3 3', '12 3', '2 2 6 2', '10 2 2 2 2 2', '4 2', '1.5 2 1.5 6', '14 3 3 3'];

export interface FamilyStyle {
  color: string;
  marker: MarkerShape;
  dashed: boolean;
  dash?: string;
}

/** Style of the index-th tool (by rank) of a one-family chart. After ten, the cycle restarts with a shifted marker. */
export function familyStyle(index: number, open: boolean): FamilyStyle {
  const ladder = open ? RED_LADDER : AMBER_LADDER;
  const n = LADDER_ORDER.length;
  const color = ladder[LADDER_ORDER[index % n]];
  const marker = MARKERS[(index + Math.floor(index / n)) % MARKERS.length];
  return open ? { color, marker, dashed: false } : { color, marker, dashed: true, dash: FAMILY_DASHES[index % FAMILY_DASHES.length] };
}

/** SVG path of a marker centred on (0, 0) with radius ~r (filled shapes; `ring` is drawn as a stroke). */
export function markerPath(shape: MarkerShape, r: number): string {
  const p = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${+(x * r).toFixed(2)},${+(y * r).toFixed(2)}`).join('L')}Z`;
  const t = 0.36; // arm half-width of plus / cross
  switch (shape) {
    case 'circle': return `M${-r},0A${r},${r} 0 1 0 ${r},0A${r},${r} 0 1 0 ${-r},0Z`;
    case 'ring': { const q = r * 0.78; return `M${-q},0A${q},${q} 0 1 0 ${q},0A${q},${q} 0 1 0 ${-q},0Z`; }
    case 'square': return p([[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]);
    case 'triangle': return p([[0, -1.1], [1.05, 0.8], [-1.05, 0.8]]);
    case 'triangleDown': return p([[0, 1.1], [1.05, -0.8], [-1.05, -0.8]]);
    case 'diamond': return p([[0, -1.15], [1, 0], [0, 1.15], [-1, 0]]);
    case 'plus': return p([[-t, -1], [t, -1], [t, -t], [1, -t], [1, t], [t, t], [t, 1], [-t, 1], [-t, t], [-1, t], [-1, -t], [-t, -t]]);
    case 'cross': {
      const a = t * Math.SQRT1_2 * 1.4, b = 0.95;
      return p([[-b, -b + a], [-b + a, -b], [0, -a], [b - a, -b], [b, -b + a], [a, 0], [b, b - a], [b - a, b], [0, a], [-b + a, b], [-b, b - a], [-a, 0]]);
    }
    case 'star': {
      const pts: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 ? 0.48 : 1.15;
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        pts.push([rad * Math.cos(ang), rad * Math.sin(ang)]);
      }
      return p(pts);
    }
    case 'bowtie': return p([[-1, -0.9], [0, 0], [-1, 0.9]]) + p([[1, -0.9], [0, 0], [1, 0.9]]);
  }
}
