import { describe, expect, it } from 'vitest';
import { presetOf, resolveTools, toggleTool, valueFor, type RankedTool } from './linePresets';
import { AMBER_LADDER, familyStyle, LADDER_ORDER, RED_LADDER } from './lineStyles';

// Ranked by recent projects: open and proprietary tools mixed, as in the chart.
const RANKED: RankedTool[] = [
  { tool: 'PSS/E', open: false }, { tool: 'PyPSA', open: true }, { tool: 'PLEXOS', open: false },
  { tool: 'OpenDSS', open: true }, { tool: 'TIMES', open: true }, { tool: 'PowerFactory', open: false },
  { tool: 'LEAP', open: false }, { tool: 'pandapower', open: true },
];
const OPEN = ['PyPSA', 'OpenDSS', 'TIMES', 'pandapower'];
const PROP = ['PSS/E', 'PLEXOS', 'PowerFactory', 'LEAP'];
const TOP = 3;

describe('line presets', () => {
  it('resolves the default, the presets and a custom pick, in ranking order', () => {
    expect(resolveTools('', RANKED, TOP)).toEqual(['PSS/E', 'PyPSA', 'PLEXOS']);
    expect(resolveTools('@open', RANKED, TOP)).toEqual(OPEN);
    expect(resolveTools('@proprietary', RANKED, TOP)).toEqual(PROP);
    expect(resolveTools('@all', RANKED, TOP)).toEqual(RANKED.map((t) => t.tool));
    expect(resolveTools('LEAP|PyPSA|Nope', RANKED, TOP)).toEqual(['PyPSA', 'LEAP']);
  });

  it('names the preset a selection is, whatever order it came in', () => {
    expect(presetOf(['PyPSA', 'PSS/E', 'PLEXOS'], RANKED, TOP)).toBe('top');
    expect(presetOf([...OPEN].reverse(), RANKED, TOP)).toBe('open');
    expect(presetOf(PROP, RANKED, TOP)).toBe('proprietary');
    expect(presetOf(RANKED.map((t) => t.tool), RANKED, TOP)).toBe('all');
    expect(presetOf(['PyPSA', 'LEAP'], RANKED, TOP)).toBe('custom');
    expect(presetOf([], RANKED, TOP)).toBe('custom');
  });

  it('stores presets as tokens and the default as nothing (an old full list becomes @all)', () => {
    expect(valueFor(['PSS/E', 'PyPSA', 'PLEXOS'], RANKED, TOP)).toBe('');
    expect(valueFor(OPEN, RANKED, TOP)).toBe('@open');
    expect(valueFor(PROP, RANKED, TOP)).toBe('@proprietary');
    expect(valueFor(resolveTools(RANKED.map((t) => t.tool).join('|'), RANKED, TOP), RANKED, TOP)).toBe('@all');
    expect(valueFor(['LEAP', 'PyPSA'], RANKED, TOP)).toBe('PyPSA|LEAP');
    expect(valueFor([], RANKED, TOP)).toBe('');
  });

  it('ticking a tool off a preset turns it into a custom pick, ticking it back restores the preset', () => {
    const minus = toggleTool('@open', RANKED, TOP, 'TIMES');
    expect(minus).toBe('PyPSA|OpenDSS|pandapower');
    expect(presetOf(resolveTools(minus, RANKED, TOP), RANKED, TOP)).toBe('custom');
    expect(toggleTool(minus, RANKED, TOP, 'TIMES')).toBe('@open');
    expect(toggleTool('PyPSA|OpenDSS|TIMES', RANKED, TOP, 'pandapower')).toBe('@open');
    expect(toggleTool('@proprietary', RANKED, TOP, 'PyPSA')).toBe('PSS/E|PyPSA|PLEXOS|PowerFactory|LEAP');
    expect(toggleTool('', RANKED, TOP, 'LEAP')).toBe('PSS/E|PyPSA|PLEXOS|LEAP');
    expect(toggleTool('PyPSA', RANKED, TOP, 'PyPSA')).toBe('');
  });

  it('an empty licence family never counts as a preset', () => {
    const onlyOpen: RankedTool[] = [{ tool: 'PyPSA', open: true }, { tool: 'TIMES', open: true }];
    expect(presetOf(['PyPSA', 'TIMES'], onlyOpen, 6)).toBe('open');
    expect(resolveTools('@proprietary', onlyOpen, 6)).toEqual([]);
  });
});

describe('one-family line styles', () => {
  it('gives ten lines ten different shades, markers and (proprietary) dashes', () => {
    for (const open of [true, false]) {
      const s = Array.from({ length: 10 }, (_, i) => familyStyle(i, open));
      expect(new Set(s.map((x) => x.color)).size).toBe(10);
      expect(new Set(s.map((x) => x.marker)).size).toBe(10);
      if (open) expect(s.every((x) => !x.dashed)).toBe(true);
      else expect(new Set(s.map((x) => x.dash)).size).toBe(10);
      expect(s.every((x) => (open ? RED_LADDER : AMBER_LADDER).includes(x.color))).toBe(true);
    }
  });
  it('neighbours in the ranking sit at least three ladder steps apart', () => {
    for (let i = 1; i < LADDER_ORDER.length; i++) expect(Math.abs(LADDER_ORDER[i] - LADDER_ORDER[i - 1])).toBeGreaterThanOrEqual(3);
    expect([...LADDER_ORDER].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
