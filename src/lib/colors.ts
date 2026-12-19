// Shared palette for every chart, on the night-blue background. The licence pair leads: a warm
// yellow-orange for open source and rose for proprietary; the remaining hues are for multi-series charts.
export const PALETTE = [
  '#f59d1c', // pumpkin orange
  '#7fb3d5', // haze blue
  '#ec7aa9', // rose
  '#5fb7a8', // sea green
  '#a08bd8', // twilight violet
  '#f2703f', // ember
  '#e3d26a', // straw
  '#8fac97', // OET sage
  '#9aa4c4', // slate
  '#e8e3da', // paper
];

export const ACCENT = '#f59d1c';
export const ACCENT_DARK = '#b56012';

/** Open-source tools: yellow-orange. Proprietary tools: rose. Used everywhere tools are coloured by licence. */
export const OPEN_SOURCE = '#f59d1c';
export const PROPRIETARY = '#ec7aa9';

/** The page background and the brightest text, for canvas, SVG and image export. */
export const NIGHT = '#080a13';
export const PAPER = '#f4efe6';

/** Two-digit hex alpha for a 0..1 opacity, to append to a #rrggbb colour. */
export function alphaHex(a: number): string {
  return Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0');
}

/** Opacity of the lighter dots: the second part of a split row (academia next to industry). */
export const LIGHT_DOT = 0.42;

/** A colour per series; after the palette's 10 hues come lighter tints of the same hues. */
export function colorFor(index: number): string {
  const base = PALETTE[index % PALETTE.length];
  return index < PALETTE.length ? base : mixWhite(base, 0.45);
}

function mixWhite(hex: string, amount: number): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${c.map((v) => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

// One line per tool: warm hues for open-source tools and cool hues for proprietary ones, so a line's colour
// never contradicts the licence pair. After each family's hues come lighter tints of them.
const WARM = ['#f59d1c', '#f2703f', '#e3d26a', '#c98a4b', '#b9d36c', '#f7c59a'];
const COOL = ['#ec7aa9', '#7fb3d5', '#a08bd8', '#5fb7a8', '#9aa4c4', '#d58fe0'];

/** Colour of the index-th open-source (or proprietary) tool in a chart with one series per tool. */
export function seriesColor(index: number, open: boolean): string {
  const family = open ? WARM : COOL;
  const base = family[index % family.length];
  return index < family.length ? base : mixWhite(base, 0.45);
}

export const CHART_GRID = '#1f2234';
export const CHART_AXIS = '#45485d';
export const CHART_TICK = '#9395ab';
export const CHART_TOOLTIP_BG = '#131626';
export const CHART_TOOLTIP_BORDER = '#2f3245';
export const CHART_TOOLTIP_TEXT = '#e8e3da';
export const CHART_CURSOR = 'rgba(245, 157, 28, 0.08)';

// Sequential map scale: from a dim dusk violet (a little evidence) through rose to bright yellow-orange
// (a lot), like city lights on a night globe. The lowest step is clearly brighter than "no data".
export const MAP_SCALE = ['#453a72', '#70427f', '#a44f84', '#d9667c', '#f08a45', '#fbc55c'];
export const MAP_NO_DATA = '#171a2a';
export const MAP_HOVER = '#f4efe6';
export const MAP_BORDER = '#080a13';
export const MAP_GRATICULE = '#151829';
export const MAP_SPHERE = '#2f3245';

// Returns -1 for "no data", otherwise the MAP_SCALE bucket index. Shared by mapColorFor() and the
// legend, so the legend's ranges always match the map. A sqrt scale keeps countries with 1-2
// projects visible next to a few countries with very many.
export function bucketIndexFor(value: number, max: number): number {
  if (!max || !Number.isFinite(max) || max <= 0 || !Number.isFinite(value) || value <= 0) return -1;
  const ratio = Math.min(1, Math.sqrt(value / max));
  return Math.min(MAP_SCALE.length - 1, Math.round(ratio * (MAP_SCALE.length - 1)));
}

export function mapColorFor(value: number, max: number): string {
  const idx = bucketIndexFor(value, max);
  return idx === -1 ? MAP_NO_DATA : MAP_SCALE[idx];
}

/** Missing or unclassifiable data (unknown decision, year…): a quiet neutral, never a category colour. */
export const UNKNOWN = '#3b4058';
export const UNKNOWN_STRIPE = '#2a2e40';
