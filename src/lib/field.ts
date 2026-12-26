// Layout of the overview's dot field: every dot stands for up to N projects (N picked by `autoDots`), and each tool's dots are packed
// into a disc (a sunflower spiral, oldest projects at the centre), so a tool's disc area follows its projects.

export interface FieldGroup {
  /** Tool name. */
  name: string;
  /** Number of dots (a tool's projects in chunks of N, rounded up). */
  n: number;
  /** Width in px the label under the disc needs. */
  labelW: number;
}

export interface Disc extends FieldGroup {
  x: number;
  y: number;
  r: number;
}

export interface FieldLayout {
  discs: Disc[];
  /** Spiral step in px: dot k of a disc sits at step × √(k + ½) from its centre. */
  step: number;
}

/** Height of the label line under each disc and the space between disc and label. */
export const LABEL_H = 16;
export const LABEL_GAP = 5;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Position of dot k in a disc at the origin. */
export function dotAt(k: number, step: number, phase = 0): { x: number; y: number } {
  const r = step * Math.sqrt(k + 0.5);
  const a = k * GOLDEN_ANGLE + phase;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

interface Box { x0: number; y0: number; x1: number; y1: number }

function labelBox(d: Disc): Box {
  const top = d.y + d.r + LABEL_GAP;
  return { x0: d.x - d.labelW / 2, y0: top, x1: d.x + d.labelW / 2, y1: top + LABEL_H };
}

function boxHitsCircle(b: Box, x: number, y: number, r: number): boolean {
  const dx = x - Math.max(b.x0, Math.min(x, b.x1));
  const dy = y - Math.max(b.y0, Math.min(y, b.y1));
  return dx * dx + dy * dy < r * r;
}

function collide(a: Disc, b: Disc, gap: number): boolean {
  const reach = a.r + b.r + gap;
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < reach * reach) return true;
  const la = labelBox(a);
  const lb = labelBox(b);
  if (boxHitsCircle(la, b.x, b.y, b.r + gap / 2) || boxHitsCircle(lb, a.x, a.y, a.r + gap / 2)) return true;
  return la.x0 < lb.x1 + 4 && lb.x0 < la.x1 + 4 && la.y0 < lb.y1 + 2 && lb.y0 < la.y1 + 2;
}

/** The same discs with a smaller spiral step (centres kept): used when dots would be larger than wanted. */
export function shrinkField(layout: FieldLayout, step: number): FieldLayout {
  if (step >= layout.step) return layout;
  return { step, discs: layout.discs.map((d) => ({ ...d, r: step * Math.sqrt(d.n) + step * 0.6 })) };
}

/**
 * Packs one disc per group into a width × height box, largest first and nearest the centre, each with room
 * for its label underneath. All discs share one dot density; it is lowered until everything fits.
 */
export function packField(groups: FieldGroup[], width: number, height: number, gap = 8): FieldLayout {
  const total = groups.reduce((a, g) => a + g.n, 0);
  if (!total || width <= 0 || height <= 0) return { discs: [], step: 0 };
  const order = [...groups].filter((g) => g.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  // Candidate centres on a grid, nearest the middle of the box first.
  const cell = Math.max(4, Math.min(width, height) / 70);
  const spots: { x: number; y: number; d: number }[] = [];
  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      spots.push({ x, y, d: ((x - width / 2) / width) ** 2 + ((y - height / 2) / height) ** 2 });
    }
  }
  spots.sort((a, b) => a.d - b.d);

  for (let fill = 0.62; fill > 0.02; fill *= 0.93) {
    const step = Math.sqrt((fill * width * height) / (Math.PI * total));
    const placed: Disc[] = [];
    let ok = true;
    for (const g of order) {
      const r = step * Math.sqrt(g.n) + step * 0.6;
      const half = Math.max(r, g.labelW / 2);
      const spot = spots.find((s) => {
        if (s.x - half < 0 || s.x + half > width || s.y - r < 0 || s.y + r + LABEL_GAP + LABEL_H > height) return false;
        const d = { ...g, x: s.x, y: s.y, r };
        return !placed.some((p) => collide(d, p, gap));
      });
      if (!spot) { ok = false; break; }
      placed.push({ ...g, x: spot.x, y: spot.y, r });
    }
    if (ok) return { discs: placed, step };
  }
  return { discs: [], step: 0 };
}
