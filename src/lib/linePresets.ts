/**
 * Which tools the "Projects per year, by tool" chart draws, kept in one URL value (`momentum_tools`):
 * - `''`             the default: the busiest tools of the last two years (top N);
 * - `@all`           every tool;
 * - `@open`          every open-source tool (preset);
 * - `@proprietary`   every proprietary tool (preset);
 * - `A|B|C`          a custom pick.
 * A custom pick that happens to equal a preset is shown (and stored) as that preset, so the preset chip lights up.
 */
export type Preset = 'top' | 'all' | 'open' | 'proprietary' | 'custom';

export interface RankedTool {
  tool: string;
  open: boolean;
}

export const PRESET_VALUE: Record<Exclude<Preset, 'custom' | 'top'>, string> = {
  all: '@all',
  open: '@open',
  proprietary: '@proprietary',
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function presetTools(preset: Exclude<Preset, 'custom'>, ranked: RankedTool[], top: number): string[] {
  if (preset === 'top') return ranked.slice(0, top).map((t) => t.tool);
  if (preset === 'all') return ranked.map((t) => t.tool);
  return ranked.filter((t) => t.open === (preset === 'open')).map((t) => t.tool);
}

/** The tools to draw for a URL value, in ranking order. Unknown tool names in a custom pick are dropped. */
export function resolveTools(picked: string, ranked: RankedTool[], top: number): string[] {
  if (!picked) return presetTools('top', ranked, top);
  const preset = (Object.keys(PRESET_VALUE) as (keyof typeof PRESET_VALUE)[]).find((k) => PRESET_VALUE[k] === picked);
  if (preset) return presetTools(preset, ranked, top);
  const names = picked.split('|');
  return ranked.filter((t) => names.includes(t.tool)).map((t) => t.tool);
}

/**
 * Which preset a selection is. The licence presets win over `all` when a family is the whole list, and over the
 * default when the top N are exactly one family; an empty family never matches.
 */
export function presetOf(tools: string[], ranked: RankedTool[], top: number): Preset {
  if (!tools.length) return 'custom';
  for (const p of ['open', 'proprietary', 'all', 'top'] as const) {
    const of = presetTools(p, ranked, top);
    if (of.length && sameSet(tools, of)) return p;
  }
  return 'custom';
}

/** The URL value for a selection: '' for the default, a preset token, or the custom list. */
export function valueFor(tools: string[], ranked: RankedTool[], top: number): string {
  const p = presetOf(tools, ranked, top);
  if (!tools.length || p === 'top') return '';
  if (p === 'custom') return ranked.filter((t) => tools.includes(t.tool)).map((t) => t.tool).join('|');
  return PRESET_VALUE[p];
}

/** Ticks or unticks one tool, starting from what is drawn now (a preset turns into a custom pick). */
export function toggleTool(picked: string, ranked: RankedTool[], top: number, tool: string): string {
  const now = resolveTools(picked, ranked, top);
  const next = now.includes(tool) ? now.filter((t) => t !== tool) : [...now, tool];
  return valueFor(next, ranked, top);
}

/** A licence preset draws one family only: its lines need shade + marker (+ dash) to be told apart. */
export const isFamilyPreset = (p: Preset): p is 'open' | 'proprietary' => p === 'open' || p === 'proprietary';
