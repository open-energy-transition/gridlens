import { describe as group, it, expect } from 'vitest';
// Read as text: Vite's JSON transform of the 27 MB file takes seconds, JSON.parse a fraction of that.
import catalogueJson from '../data/catalogue.json?raw';
import type { CatalogueRecord } from '../types';
import { buildOrgIndex, describe, findOrgs, parseQuestion, placeLabel, queryFromJson, runCompare, runQuery, REGIONS } from './ask';
import { valuesOf } from './multi';

const catalogue = JSON.parse(catalogueJson) as CatalogueRecord[];
const countries = [...new Set(catalogue.flatMap((r) => r.countries))];
const orgs = buildOrgIndex(catalogue);
const ask = (q: string) => parseQuestion(q, countries, 2026, orgs);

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

group('organizations', () => {
  it('finds organizations by name and short form', () => {
    expect(findOrgs('What does Eskom use?', orgs).some((n) => n.startsWith('Eskom'))).toBe(true);
    expect(findOrgs('Which tools does AEMO use?', orgs).some((n) => n.includes('(AEMO)'))).toBe(true);
    expect(findOrgs('Which tools are used in the US?', orgs)).toEqual([]);
  });

  it('answers what one organization uses, by tool', () => {
    const q = ask('What does Eskom use?');
    expect(q.organizations?.some((n) => n.startsWith('Eskom'))).toBe(true);
    expect(q.groupBy).toBe('tool');
    const a = runQuery(catalogue, q, 2026);
    expect(a.projects).toBeGreaterThan(0);
    expect(a.records.every((r) => r.organizations.some((o) => q.organizations!.includes(o.name)))).toBe(true);
    expect(a.organizations).toBeLessThanOrEqual(q.organizations!.length);
  });
});

group('understanding', () => {
  it('flags questions it cannot read', () => {
    expect(runQuery(catalogue, ask('Tell me something interesting'), 2026).understood).toBe(false);
    expect(runQuery(catalogue, ask('Who uses PyPSA?'), 2026).understood).toBe(true);
  });

  it('shows all years unless a year is asked for', () => {
    expect(describe(ask('Who uses PyPSA?'), 2026)).toContain('All years');
  });
});

group('years and exclusions', () => {
  it('reads exact years, ranges and before', () => {
    expect([ask('PLEXOS studies in 2023').yearFrom, ask('PLEXOS studies in 2023').yearTo]).toEqual([2023, 2023]);
    expect([ask('PyPSA 2020-2024').yearFrom, ask('PyPSA 2020-2024').yearTo]).toEqual([2020, 2024]);
    expect(ask('PyPSA between 2019 and 2021').yearTo).toBe(2021);
    expect(ask('PSS/E before 2015').yearTo).toBe(2014);
    expect(describe(ask('PLEXOS studies in 2023'), 2026)).toContain('In 2023');
    const a = runQuery(catalogue, ask('PyPSA 2020-2024'), 2026);
    expect(a.records.every((r) => r.year! >= 2020 && r.year! <= 2024)).toBe(true);
  });

  it('leaves out a region or country', () => {
    const q = ask('Where is Balmorel used outside Europe?');
    expect(q.excluded).toBe('Europe');
    expect(valuesOf(q.filters.country)).not.toContain('Denmark');
    expect(valuesOf(q.filters.country)).toContain('China');
    const r = ask('Who uses PLEXOS in Asia except China?');
    expect(valuesOf(r.filters.country)).toContain('India');
    expect(valuesOf(r.filters.country)).not.toContain('China');
    expect(describe(q)).toContain('Outside Europe');
    expect(describe(r)).toContain('Asia except China');
  });

  it('takes the same from an AI proposal', () => {
    const q = queryFromJson({ tools: ['Balmorel'], exclude_region: 'Europe', year_from: 2018, year_to: 2022, organizations: ['Eskom'] },
      countries, 2026, orgs);
    expect(valuesOf(q.filters.country)).not.toContain('Germany');
    expect([q.yearFrom, q.yearTo]).toEqual([2018, 2022]);
    expect(q.organizations?.some((n) => n.startsWith('Eskom'))).toBe(true);
  });

  it('names a long list of left-out countries briefly', () => {
    expect(placeLabel(REGIONS.Europe.filter((c) => countries.includes(c)))).toBe('Europe');
    expect(placeLabel(['Chile', 'Peru'])).toBe('Chile, Peru');
    expect(placeLabel(['Chile', 'Peru', 'Kenya', 'India', 'Japan'])).toBe('5 countries');
  });
});

group('comparison', () => {
  it('puts compared tools side by side', () => {
    const q = ask('PLEXOS vs PyPSA in Germany');
    expect(q.compare).toEqual({ by: 'tool', values: ['PLEXOS', 'PyPSA'] });
    const cols = runCompare(catalogue, q, 2026);
    expect(cols.map((c) => c.label)).toEqual(['PLEXOS', 'PyPSA']);
    expect(cols.every((c) => c.answer.records.every((r) => r.tool_name === c.label))).toBe(true);
    expect(cols[0].answer.projects + cols[1].answer.projects).toBe(runQuery(catalogue, q, 2026).projects);
  });

  it('compares countries, and only when asked to', () => {
    expect(ask('Compare PyPSA use in Germany and France').compare).toEqual({ by: 'country', values: ['Germany', 'France'] });
    expect(ask('Who uses PLEXOS or PyPSA in Chile?').compare).toBeUndefined();
  });
});
