// Shared palette for every chart, on the dark card (#1c1c1c). The licence pair leads: the data red for open source,
// amber for proprietary. Charts whose series are not tools (organization types, regions…) use the hues below, taken
// from or near OET's secondary palette; they avoid red and amber, so a category never reads as a licence.
export const PALETTE = [
  '#38865e', // OET dark green
  '#7f1a3f', // OET Deep Red
  '#4a7bb7', // steel blue
  '#83c454', // OET light green
  '#8a6cc4', // violet
  '#e8742a', // orange
  '#969696', // OET grey
  '#2f9e9e', // teal
  '#c9a227', // ochre
];

/** UI accent: OET Red (small marks only). */
export const ACCENT = '#e31937';

/**
 * Open-source tools: the lifted data red #ff3350 (OET Red #e31937 drops to ~2.4:1 on the dark card for protanopes,
 * the lifted red keeps 3.2:1); OET Red stays for the UI and the logo. Proprietary tools: amber #f2a900 (8.5:1 on the
 * card). Red against amber stays apart for red-green colour-blind readers (red turns a dark olive, amber stays a
 * bright yellow).
 */
export const OPEN_SOURCE = '#ff3350';
export const PROPRIETARY = '#f2a900';

/** The card background and the text colour, for canvas, SVG and image export. */
export const PAGE = '#1c1c1c';
export const INK = '#ededec';
/** The page and the night of the closing picture. */
export const NIGHT = '#141414';

/**
 * How far an academia & research dot (the second part of a split row) is mixed towards the card: a solid, opaque
 * tint of its licence colour, drawn with no edge (a crisp edge round a translucent fill reads as a hollow ring on a
 * DPR 3 phone).
 */
export const ACADEMIA_TINT = 0.52;

/** The academia & research tint of a #rrggbb colour (see `ACADEMIA_TINT`). */
export function academiaTint(hex: string): string {
  return mix(hex, PAGE, ACADEMIA_TINT);
}

/** A #rrggbb colour mixed `amount` of the way towards another one (in sRGB). */
export function mix(hex: string, towards: string, amount: number): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [rgb(hex), rgb(towards)];
  return `#${a.map((v, k) => Math.round(v + (b[k] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** Two-digit hex alpha for a 0..1 opacity, to append to a #rrggbb colour. */
export function alphaHex(a: number): string {
  return Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0');
}

/** Inline style for a small filled swatch. */
export function swatch(hex: string): { background: string } {
  return { background: hex };
}

/** A colour per series; after the palette's hues come lighter tints of the same hues. */
export function colorFor(index: number): string {
  const base = PALETTE[index % PALETTE.length];
  return index < PALETTE.length ? base : mix(base, '#ffffff', 0.45);
}

// One line per tool: the data red and its tints for open-source tools, mid-lightness ambers for proprietary ones, so a
// line's colour never contradicts the licence pair. Every step is >= 3:1 on the card (pale ambers read as white lines).
const WARM = [OPEN_SOURCE, '#ffb4be', '#ff6b7f', '#f7d0d6', '#fd9693', '#e8899a'];
const COOL = [PROPRIETARY, '#c98c00', '#ffc533', '#b38a2e', '#ffd666', '#d99a1a'];

/**
 * Colour of the index-th open-source (or proprietary) tool in a chart with one series per tool. Proprietary lines
 * repeat their six shades without tints; their dash pattern tells them apart.
 */
export function seriesColor(index: number, open: boolean): string {
  const family = open ? WARM : COOL;
  const base = family[index % family.length];
  return index < family.length || !open ? base : mix(base, '#ffffff', 0.45);
}

/** Dash patterns for proprietary lines (dashed already means proprietary): one per tool, so equal shades still differ. */
export const DASHES = ['6 3', '1.5 3', '8 3 2 3', '3 3', '12 3', '2 2 6 2'];

/** Dash pattern of the index-th proprietary tool line; after six, colour and pattern shift so pairs stay unique. */
export function seriesDash(index: number): string {
  return DASHES[(index + Math.floor(index / DASHES.length)) % DASHES.length];
}

export const CHART_GRID = '#2a2a2a';
export const CHART_AXIS = '#4d4d4d';
export const CHART_TICK = '#969696';
export const CHART_TOOLTIP_BG = '#1c1c1c';
export const CHART_TOOLTIP_BORDER = '#2a2a2a';
export const CHART_TOOLTIP_TEXT = '#ededec';
export const CHART_CURSOR = 'rgba(255, 255, 255, 0.05)';

// Sequential map scale: a clearly visible mid red (a little evidence, L* 37) through the data red to light pink (a lot,
// L* 82, still apart from the white hover), 8-10 L* apart per step, so more evidence is always more visible against
// the card. "No data" is a mid grey #3a3a3a (L* 24) with a #555 diagonal hatch (an SVG pattern, see `WorldMap`):
// darker than every data step AND textured, so it stays apart from the lowest step for red-green colour-blind readers
// and in greyscale too.
export const MAP_SCALE = ['#a3263e', '#cf2c47', OPEN_SOURCE, '#ff7084', '#ff97a5', '#ffbcc5'];
export const MAP_NO_DATA = '#3a3a3a';
export const MAP_NO_DATA_HATCH = '#555555';
export const MAP_HOVER = '#ffffff';
export const MAP_BORDER = '#1c1c1c';
export const MAP_GRATICULE = '#232323';
export const MAP_SPHERE = '#2e2e2e';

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
export const UNKNOWN = '#4d4c4c';
export const UNKNOWN_STRIPE = '#2a2a2a';
