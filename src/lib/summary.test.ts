import { describe, expect, it } from 'vitest';
import type { CatalogueRecord } from '../types';
import { buildSummary, fieldGroups, heroFacts, recentProjects, summaryRecords } from './summary';
import { projectImpact } from './impact';
import { periodLabel } from './filters';

const rec = (id: string, tool: string, year: number | null, date = '', extra: Partial<CatalogueRecord> = {}) => ({
  project_id: id, tool_name: tool, year, date, countries: ['Chile'], organizations: [{ name: `Org ${id}`, role: 'direct_user', category: 'utility' }],
  institution_category: 'utility', role: 'direct_user', ...extra,
}) as unknown as CatalogueRecord;

describe('build-time summary for the hero', () => {
  const catalogue = [
    rec('a', 'PyPSA', 2024, '2024-05-01'), rec('b', 'PLEXOS', 2025), rec('c', 'PyPSA', 2019, '2019-02-01'),
    rec('d', 'PyPSA', 2010), rec('e', 'PLEXOS', null), rec('f', 'PyPSA', 2021, '', { countries: ['Peru'] }),
  ];

  it('has the same figures the overview computes from the index', () => {
    const s = buildSummary(catalogue, 2026, 2017);
    const recent = recentProjects(catalogue, 2017);
    expect(s.facts).toEqual(heroFacts(catalogue, recent, 2026));
    expect(s.facts.projects).toBe(4); // dated, 2017 or later
    expect(s.facts.countries).toBe(2);
    expect(s.year).toBe(2026);
  });

  it('keeps the dot field: same tools in the same order, one impact per project in field order', () => {
    const s = buildSummary(catalogue, 2026, 2017);
    const groups = fieldGroups(recentProjects(catalogue, 2017));
    expect(s.field.map(([t]) => t)).toEqual([...groups.keys()]);
    s.field.forEach(([tool, codes]) => {
      expect(codes.length).toBe(groups.get(tool)!.length);
      expect([...codes].map((c) => ({ h: 'high', m: 'medium', l: 'low' })[c])).toEqual(groups.get(tool)!.map(projectImpact));
    });
    // PyPSA oldest first: 2019, 2021, 2024.
    expect(groups.get('PyPSA')!.map((r) => r.project_id)).toEqual(['c', 'f', 'a']);
    const stand = summaryRecords(s);
    expect(stand).toHaveLength(4);
    expect([...fieldGroups(stand).keys()]).toEqual([...groups.keys()]);
  });

  it('is a few KB for the real catalogue', async () => {
    const rows = (await import('../data/catalogue.json')).default as unknown as CatalogueRecord[];
    const s = buildSummary(rows, 2026, 2017);
    expect(JSON.stringify(s).length).toBeLessThan(16_000);
    expect(s.field.reduce((a, [, c]) => a + c.length, 0)).toBe(s.facts.projects);
  }, 30_000);
});

describe('period label in page headings', () => {
  it('names the years of the shared period', () => {
    expect(periodLabel('2', 2026)).toBe('2025\u2060–\u20602026');
    expect(periodLabel('1', 2026)).toBe('2026');
    expect(periodLabel('All', 2026)).toBe('all years');
  });
});
