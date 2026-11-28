import { describe as group, it, expect } from 'vitest';
import catalogueData from '../data/catalogue.json';
import type { CatalogueRecord } from '../types';
import { describe, parseQuestion, queryFromJson, runQuery, REGIONS } from './ask';
import { valuesOf } from './multi';

const catalogue = catalogueData as CatalogueRecord[];
const countries = [...new Set(catalogue.flatMap((r) => r.countries))];

group('parseQuestion', () => {
  it('reads tool, organization type and region', () => {
    const q = parseQuestion('Which regulators use PLEXOS in Africa?', countries, 2026);
    expect(q.filters.toolName).toBe('PLEXOS');
    expect(q.filters.orgType).toBe('regulator');
    expect(q.region).toBe('Africa');
    expect(valuesOf(q.filters.country)).toContain('Kenya');
    expect(q.groupBy).toBe('organization');
  });

  it('only counts LEAP and TIMES in capitals', () => {
    expect(parseQuestion('Who uses LEAP in Ghana?', countries).filters.toolName).toBe('LEAP');
    expect(parseQuestion('How many times was PyPSA used in Kenya?', countries).filters.toolName).toBe('PyPSA');
  });

  it('reads countries, aliases and years', () => {
    const q = parseQuestion('Which tools do US grid operators use since 2020?', countries, 2026);
    expect(q.filters.country).toBe('United States');
    expect(q.filters.orgType).toBe('grid_operator');
    expect(q.filters.period).toBe('7');
    expect(q.groupBy).toBe('tool');
    expect(parseQuestion('PyPSA in Niger', countries).filters.country).toBe('Niger');
  });

  it('reads region adjectives', () => {
    expect(parseQuestion('Which consultancies help Latin American governments?', countries).region).toBe('Latin America & Caribbean');
    expect(parseQuestion('African utilities using PSS/E', countries).region).toBe('Africa');
  });

  it('reads decisions and licence', () => {
    const q = parseQuestion('Which open-source tools are used for transmission planning in Europe?', countries);
    expect(q.filters.license).toBe('open_source');
    expect(q.filters.decision).toBe('Transmission & Distribution Planning');
    expect(q.region).toBe('Europe');
  });
});

group('runQuery', () => {
  it('counts projects and lists organizations from the catalogue', () => {
    const a = runQuery(catalogue, parseQuestion('Who uses PyPSA in India?', countries));
    expect(a.projects).toBeGreaterThan(0);
    expect(a.records.every((r) => r.tool_name === 'PyPSA')).toBe(true);
    expect(a.groups[0].count).toBeGreaterThan(0);
    expect(a.examples.length).toBeGreaterThan(0);
    expect(a.sentence).toMatch(/projects? by .* organizations? in/);
  });

  it('says so when nothing matches', () => {
    const a = runQuery(catalogue, parseQuestion('Which regulators use SERVM in Tonga?', countries));
    expect(a.projects).toBe(0);
    expect(a.sentence).toMatch(/No projects/);
  });
});

group('queryFromJson', () => {
  it('keeps only known values from an AI proposal', () => {
    const q = queryFromJson({ tools: ['PLEXOS', 'Excel'], countries: ['Atlantis', 'Chile'], organization_types: ['regulator', 'aliens'],
      decisions: ['Markets & Prices', 'Rule the world'], since_year: 2021, group_by: 'organization; drop table' }, countries, 2026);
    expect(q.filters.toolName).toBe('PLEXOS');
    expect(q.filters.country).toBe('Chile');
    expect(q.filters.orgType).toBe('regulator');
    expect(q.filters.decision).toBe('Markets & Prices');
    expect(q.filters.period).toBe('6');
    expect(q.groupBy).toBeNull();
    expect(describe(q, 2026)).toContain('Since 2021');
  });

  it('expands a region and ignores garbage', () => {
    expect(queryFromJson({ region: 'Oceania' }, countries).filters.country.split('|')).toEqual(
      REGIONS.Oceania.filter((c) => countries.includes(c)));
    expect(queryFromJson('nonsense', countries).filters.toolName).toBe('All');
  });
});
