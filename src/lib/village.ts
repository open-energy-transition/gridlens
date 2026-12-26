// The picture at the foot of every page: a village at night under a brushstroke sky, painted in code. Every shape
// is a set of short brushstrokes laid along a direction, the way thick paint is built up. A few things are made of
// dots instead: the stars, the moon, one hill, some roofs. Seeded, so the picture is the same on every visit.
import { ACCENT, NIGHT } from './colors';

/** OET Yellow: the village's lights (the scene keeps its own night colours; not the licence colour). */
const YELLOW = '#fbd602';

export const SCENE = { w: 1600, h: 360 };

/** Strokes sharing colour, width and opacity, joined into one path. */
export interface Strokes { d: string; color: string; width: number; opacity: number }
export interface Fill { d: string; color: string }
/** A filled shape (so a hill hides what is behind it), then the strokes on it. */
export interface Layer { fills: Fill[]; strokes: Strokes[] }
/** A lit window; `glow` > 0 is the delay (s) of its slow glow, 0 a steady light. */
export interface Win { x: number; y: number; w: number; h: number; color: string; glow: number }
export interface Dot { x: number; y: number; r: number; color: string }
/** A star as a cluster of dots around (x, y); the dots are placed relative to it. */
export interface Star { x: number; y: number; r: number; dots: Dot[] }

const TAU = Math.PI * 2;
const ramp = (v: number) => Math.min(1, Math.max(0, v));
const f = (n: number) => n.toFixed(1);
const pick = (pal: string[], r: number, bias = 1) => pal[Math.min(pal.length - 1, Math.floor(r ** bias * pal.length))];
const circle = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

// OET Deep Black night warming to OET Deep Red at dusk, then the warm lights: OET Yellow and OET Red.
const SKY = ['#121111', '#161414', '#1b1717', '#221a1c', '#2c1b22', '#391d2a'];
const FAR = ['#221a1c', '#2c1b22', '#391d2a', '#4d1f32'];
const MID = ['#0e0d0d', '#141313', '#1a1617', '#241a1e'];
const NEAR = [NIGHT, '#100f0f', '#131212', '#181616'];
const WARM = ['#f5b800', YELLOW, '#fde45a', '#fff0a0'];
/** Red light: OET Red and its tints, for the spire, the moon's dots and a few star dots. */
const RED = ACCENT;
const DUSK = '#7f1a3f';
/** The dotted hill in amber with dark dots, after Yayoi Kusama's pumpkins (as on gridlens.org). */
const MOUND_TONES = ['#7c4710', '#8f5614', '#a2651c', '#b27428'];
const LAMPS = [YELLOW, '#fde45a', '#fff0a0', '#ff6a4d'];
const PALE = '#fff0a0';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function collect() {
  const map = new Map<string, Strokes>();
  return {
    add(d: string, color: string, width: number, opacity: number) {
      // Three strengths of paint are enough to look hand-made, and keep the number of paths small.
      const o = opacity < 0.62 ? 0.55 : opacity < 0.86 ? 0.78 : 1;
      const key = `${color}|${width}|${o}`;
      const g = map.get(key);
      if (g) g.d += d;
      else map.set(key, { d, color, width, opacity: o });
    },
    strokes: () => [...map.values()],
  };
}

interface DabOptions {
  /** Area to cover: x0, y0, x1, y1. */
  box: [number, number, number, number];
  /** Distance between strokes, across and down. */
  gap: [number, number];
  /** 0..1: how much paint a point gets (0 = none). */
  inside: (x: number, y: number) => number;
  /** Stroke direction at a point, in radians. */
  dir: (x: number, y: number) => number;
  len: [number, number];
  width: number[];
  color: (r: number) => string;
  /** Re-read the direction along the stroke, so it follows a flow. */
  follow?: boolean;
  steps?: number;
}

/** Covers an area with short brushstrokes. */
function dabs(rnd: () => number, o: DabOptions): Strokes[] {
  const out = collect();
  const [x0, y0, x1, y1] = o.box;
  const [gx, gy] = o.gap;
  const n = o.steps ?? 3;
  let row = 0;
  for (let y = y0; y <= y1; y += gy, row++) {
    for (let x = x0 + ((row % 2) * gx) / 2; x <= x1; x += gx) {
      let px = x + (rnd() - 0.5) * gx * 0.9;
      let py = y + (rnd() - 0.5) * gy * 0.9;
      const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
      const a = o.inside(px, py);
      if (a <= 0.04 || r4 > Math.sqrt(a)) continue;
      const len = o.len[0] + r1 * (o.len[1] - o.len[0]);
      let ang = o.dir(px, py) + (r2 - 0.5) * 0.25;
      let d = `M${f(px)} ${f(py)}`;
      for (let k = 0; k < n; k++) {
        if (o.follow && k) ang = o.dir(px, py);
        else ang += 0.25 / n;
        px += (Math.cos(ang) * len) / n;
        py += (Math.sin(ang) * len) / n;
        d += `L${f(px)} ${f(py)}`;
      }
      out.add(d, o.color(r3), o.width[Math.floor(r2 * o.width.length)], (0.6 + r1 * 0.4) * (0.5 + 0.5 * a));
    }
  }
  return out.strokes();
}

/** The sky: wind in long strokes, curling around a few points, thinning out towards the top of the picture. */
function sky(w: number, h: number, curls: { x: number; y: number; r: number; pull: number }[], seed: number): Layer {
  const strokes = dabs(mulberry32(seed), {
    box: [0, 0, w, h], gap: [30, 13], len: [24, 44], width: [3.4, 4.4, 5.6], steps: 6, follow: true,
    inside: (_x, y) => ramp((y - 6) / 120),
    dir: (x, y) => {
      let vx = 1, vy = 0.34 * Math.sin(x / 130 + y / 85 + seed) + 0.14 * Math.sin(y / 36);
      for (const c of curls) {
        const dx = x - c.x, dy = y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = c.pull * Math.exp(-((d / (c.r * 1.45)) ** 2));
        vx += (-dy / d) * k; vy += (dx / d) * k;
      }
      return Math.atan2(vy, vx);
    },
    color: (r) => (r > 0.985 ? DUSK : pick(SKY, r / 0.985, 1.5)),
  });
  return { fills: [], strokes };
}

/** A rolling hill under the line `top(x)`: a filled shape, then strokes that follow the slope (down to `floor(x)`, where another hill covers it). */
function hill(w: number, h: number, top: (x: number) => number, pal: string[], fill: string, seed: number, floor: (x: number) => number = () => h): Layer {
  let d = `M0 ${h}`;
  let min = h;
  for (let x = 0; x <= w; x += 16) { d += `L${x} ${f(top(x))}`; min = Math.min(min, top(x)); }
  d += `L${w} ${f(top(w))}L${w} ${h}Z`;
  const strokes = dabs(mulberry32(seed), {
    box: [0, min, w, h], gap: [24, 10], len: [16, 30], width: [3.6, 4.6, 5.6],
    inside: (x, y) => (y > top(x) + 3 && y < floor(x) ? 1 : 0),
    dir: (x) => Math.atan2(top(x + 10) - top(x - 10), 20),
    color: (r) => pick(pal, r, 1.3),
  });
  return { fills: [{ d, color: fill }], strokes };
}

/** Rows of dots on a hill, following its outline; they shrink towards its sides. `size(x)` is 0..1. */
function hillDots(top: (x: number) => number, x0: number, x1: number, floor: (x: number) => number, size: (x: number) => number): Fill {
  let d = '';
  for (let row = 0; row < 8; row++) {
    for (let x = x0 + (row % 2) * 14; x <= x1; x += 28) {
      const y = top(x) + 15 + row * 20;
      const r = 5.4 * size(x) ** 0.6 * (1 - row * 0.04);
      if (r >= 1.3 && y + r < floor(x)) d += circle(x, y, r);
    }
  }
  return { d, color: NIGHT };
}

/** A tall dark tree like a flame: strokes rising and curling inside a tapering shape. Local size w × h, rooted at the bottom. */
function tree(w: number, h: number, seed: number): Layer {
  const cx = (t: number) => w / 2 + Math.sin(t * 5 + seed) * w * 0.08 * t;
  const hw = (t: number) => (w / 2) * 0.9 * (t < 0.2 ? 0.5 + 0.5 * (t / 0.2) : (1 - (t - 0.2) / 0.8) ** 0.72);
  let left = '', right = '';
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const y = h - t * h;
    const wob = 1 + 0.16 * Math.sin(i * 2.4 + seed);
    left += `L${f(cx(t) - hw(t) * wob)} ${f(y)}`;
    right = `L${f(cx(t) + hw(t) * (2 - wob))} ${f(y)}` + right;
  }
  const strokes = dabs(mulberry32(seed), {
    box: [0, 0, w, h], gap: [8, 9], len: [16, 32], width: [3, 4, 5], steps: 4, follow: true,
    inside: (x, y) => { const t = (h - y) / h; return Math.abs(x - cx(t)) < hw(t) ? 1 : 0; },
    dir: (x, y) => -Math.PI / 2 + Math.sin(y / 21 + x / 8 + seed) * 0.75,
    color: (r) => (r > 0.97 ? DUSK : pick(['#070707', '#0d0c0c', '#121111', '#1b1717', '#2c1b22'], r / 0.97, 1.2)),
  });
  return { fills: [{ d: `M${f(cx(0))} ${h}${left}${right}Z`, color: '#0b0a0a' }], strokes };
}

/** Houses and a church along a slope, with lit windows. Every third roof or so is red with a pattern of dots. */
function village(x0: number, x1: number, ground: (x: number) => number, n: number, seed: number, scale: number): { layer: Layer; windows: Win[] } {
  const rnd = mulberry32(seed);
  const out = collect();
  const fills: Fill[] = [];
  const windows: Win[] = [];
  let roofDots = '';
  const church = Math.floor(n * 0.45);
  for (let i = 0; i < n; i++) {
    const cx = x0 + ((i + 0.2 + rnd() * 0.6) / n) * (x1 - x0);
    const bw = (20 + rnd() * 16) * scale;
    const bh = (13 + rnd() * 12) * scale;
    const by = ground(cx) + 5 * scale;
    const roof = (8 + rnd() * 8) * scale;
    const l = cx - bw / 2, r = cx + bw / 2, t = by - bh;
    fills.push({ d: `M${f(l)} ${f(by)}L${f(l)} ${f(t)}L${f(r)} ${f(t)}L${f(r)} ${f(by)}Z`, color: rnd() < 0.5 ? '#0d0c0c' : '#121111' });
    const tip = cx + (rnd() - 0.5) * bw * 0.3;
    const eave = bw / 2 + 2 * scale;
    const dotted = rnd() < 0.34 && i !== church;
    const outline = `M${f(cx - eave)} ${f(t)}L${f(tip)} ${f(t - roof)}L${f(cx + eave)} ${f(t)}`;
    fills.push({ d: `${outline}Z`, color: dotted ? '#9c1430' : '#1f1a1b' });
    out.add(outline, dotted ? '#ff8797' : rnd() < 0.5 ? '#9c1430' : DUSK, 2 * scale, 1);
    out.add(`M${f(l)} ${f(t + 1)}L${f(l + (rnd() - 0.5) * 2)} ${f(by)}M${f(r)} ${f(t + 1)}L${f(r + (rnd() - 0.5) * 2)} ${f(by)}`, '#2c2526', 1.6 * scale, 0.8);
    if (dotted) {
      // Three dots along the eaves, two above them.
      for (const [up, count] of [[0.24, 3], [0.56, 2]] as const) {
        const mid = cx + (tip - cx) * up;
        const half = eave * (1 - up) * 0.62;
        for (let k = 0; k < count; k++) roofDots += circle(mid - half + (2 * half * k) / (count - 1), t - roof * up, roof * 0.1);
      }
    }
    const lit = rnd();
    const count = lit < 0.2 ? 0 : lit < 0.7 ? 1 : 2;
    for (let k = 0; k < count; k++) {
      const ww = (3.4 + rnd() * 1.6) * scale;
      windows.push({ x: l + bw * (count === 1 ? 0.3 + rnd() * 0.4 : 0.22 + k * 0.42), y: t + bh * (0.3 + rnd() * 0.2), w: ww, h: ww * 1.25, color: pick(LAMPS, rnd()), glow: rnd() < 0.4 ? 0.1 + rnd() * 6 : 0 });
    }
    if (i === church) {
      const sx = cx + bw * 0.2, sw = 9 * scale, sh = 30 * scale, top = t - sh;
      const spire = `M${f(sx - sw / 2 - 1.5)} ${f(top)}L${f(sx)} ${f(top - 44 * scale)}L${f(sx + sw / 2 + 1.5)} ${f(top)}`;
      fills.push({ d: `M${f(sx - sw / 2)} ${f(by)}L${f(sx - sw / 2)} ${f(top)}L${f(sx + sw / 2)} ${f(top)}L${f(sx + sw / 2)} ${f(by)}Z`, color: '#0d0c0c' });
      fills.push({ d: `${spire}Z`, color: '#1f1a1b' });
      out.add(spire, RED, 2 * scale, 0.9);
      windows.push({ x: sx - 1.6 * scale, y: top + 8 * scale, w: 3.2 * scale, h: 6 * scale, color: PALE, glow: 0 });
    }
  }
  fills.push({ d: roofDots, color: NIGHT });
  return { layer: { fills, strokes: out.strokes() }, windows };
}

/** A star: one dot with two loose rings of smaller dots around it, warm with a few red ones. */
function star(x: number, y: number, r: number, seed: number, core = true): Star {
  const rnd = mulberry32(seed);
  const dots: Dot[] = core ? [{ x: 0, y: 0, r: r * 0.24, color: PALE }] : [];
  for (const [at, count, size] of [[0.52, 6, 0.12], [0.9, 11, 0.075]]) {
    const turn = rnd() * TAU;
    for (let k = 0; k < count; k++) {
      const a = turn + (k / count) * TAU + (rnd() - 0.5) * 0.3;
      const d = r * at * (0.92 + rnd() * 0.16);
      dots.push({ x: d * Math.cos(a), y: d * Math.sin(a), r: r * size * (0.75 + rnd() * 0.5), color: rnd() < 0.22 ? RED : pick(WARM, rnd()) });
    }
  }
  return { x, y, r, dots };
}

/** The moon: a pale yellow disc with OET red polka dots. */
function moon(x: number, y: number, r: number): Fill[] {
  let dots = '';
  const step = r * 0.5;
  for (let row = -3; row <= 3; row++) {
    for (let col = -3; col <= 3; col++) {
      const dx = (col + (row % 2 ? 0.5 : 0)) * step, dy = row * step * 0.87;
      const size = r * (0.085 + 0.035 * ((row * 3 + col * 5 + 14) % 3));
      if (Math.hypot(dx, dy) + size < r - 1.5) dots += circle(x + dx, y + dy, size);
    }
  }
  return [{ d: circle(x, y, r), color: '#fde45a' }, { d: dots, color: RED }];
}

const MOON = { x: 905, y: 84, r: 30 };
const STARS: [number, number, number][] = [[120, 78, 20], [318, 118, 13], [522, 62, 23], [662, 122, 12], [1150, 66, 19], [1318, 118, 14], [1478, 70, 22], [770, 50, 12], [1262, 44, 10]];
const TREES = [{ x: 86, y: 100, w: 70, h: 260 }, { x: 150, y: 166, w: 48, h: 190 }, { x: 1418, y: 126, w: 62, h: 234 }, { x: 742, y: 196, w: 38, h: 150 }];
/** The one hill covered in dots: an amber mound behind the village. */
const MOUND = { x: 1040, w: 175, h: 112 };

export function buildVillage() {
  const { w, h } = SCENE;
  const far = (x: number) => 180 + 38 * Math.sin(x / 210 + 0.6) + 16 * Math.sin(x / 71 + 2);
  const mid = (x: number) => 244 + 22 * Math.sin(x / 160 + 2.2) + 9 * Math.sin(x / 47);
  const near = (x: number) => 306 + 16 * Math.sin(x / 230 + 4) + 6 * Math.sin(x / 59 + 1);
  const bump = (x: number) => Math.exp(-(((x - MOUND.x) / MOUND.w) ** 2));
  const mound = (x: number) => mid(x) + 40 - MOUND.h * bump(x);
  const houses = village(250, 1350, mid, 26, 22, 1.25);
  // A window behind a tree stays a steady light: glowing ones are drawn above everything else.
  const hidden = (x: number) => TREES.some((t) => x > t.x - 6 && x < t.x + t.w + 6);
  return {
    sky: sky(w, 250, [{ ...MOON, r: 70, pull: 1.6 }, { x: 522, y: 62, r: 60, pull: -1.3 }, { x: 1478, y: 70, r: 60, pull: 1.2 }], 5),
    moon: moon(MOON.x, MOON.y, MOON.r),
    far: hill(w, h, far, FAR, '#1f1819', 21),
    mound: hill(w, h, mound, MOUND_TONES, '#93591a', 27, (x) => mid(x) + 8),
    moundDots: hillDots(mound, MOUND.x - 2.2 * MOUND.w, MOUND.x + 2.2 * MOUND.w, (x) => mid(x) + 4, bump),
    village: houses.layer,
    windows: houses.windows.map((win) => (hidden(win.x) ? { ...win, glow: 0 } : win)),
    mid: hill(w, h, mid, MID, '#100f0f', 23),
    trees: TREES.map((t, i) => ({ ...t, layer: tree(t.w, t.h, 31 + i) })),
    near: hill(w, h, near, NEAR, NIGHT, 25),
    stars: [...STARS.map(([x, y, r], i) => star(x, y, r, 60 + i)), star(MOON.x, MOON.y, MOON.r * 1.9, 80, false)],
  };
}

export type Village = ReturnType<typeof buildVillage>;
