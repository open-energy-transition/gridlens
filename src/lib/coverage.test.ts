import { describe, expect, it } from 'vitest';
import type { CatalogueRecord } from '../types';
import { checkedCountries, countByLevel, countriesForToolGold, countryCoverage, decisionMakers, nextStep, toolCoverage } from './coverage';

const at = new Date('2027-01-15T00:00:00Z');
const rec = (tool: string, country: string) => ({ tool_name: tool, countries: [country] }) as unknown as CatalogueRecord;

describe('countryCoverage', () => {
  it('reads Gold and Silver countries from coverage.json, every other country is Bronze', () => {
    expect(countryCoverage('Spain', at).level).toBe('gold');
    expect(countryCoverage('Netherlands', at).level).toBe('silver');
    expect(countryCoverage('Chile', at)).toEqual({ level: 'bronze', stale: false, funding: [] });
    expect(countryCoverage('Spain', at).organizations).toBeGreaterThan(50);
  });

  it('drops one level when the last search is over a year old', () => {
    const later = new Date('2028-03-01T00:00:00Z');
    expect(countryCoverage('Spain', later)).toMatchObject({ level: 'silver', stale: true });
    expect(countryCoverage('Netherlands', later)).toMatchObject({ level: 'bronze', stale: true });
  });

  it('lists checked countries best first', () => {
    const list = checkedCountries(at);
    expect(list[0].level).toBe('gold');
    expect(list.at(-1)!.level).toBe('silver');
    expect(countByLevel(list).map((x) => x.level)).toEqual(['silver', 'gold']);
  });
});

describe('toolCoverage', () => {
  it('is Gold when at least half its single-country projects lie in checked countries', () => {
    const records = [rec('PLEXOS', 'Spain'), rec('PLEXOS', 'Chile')];
    expect(toolCoverage('PLEXOS', records, at)).toMatchObject({ level: 'gold', share: 0.5 });
    expect(toolCoverage('PLEXOS', [...records, rec('PLEXOS', 'Peru')], at).level).toBe('silver');
  });

  it('ignores multi-country projects for the share', () => {
    const multi = { tool_name: 'PLEXOS', countries: ['Chile', 'Peru'] } as unknown as CatalogueRecord;
    expect(toolCoverage('PLEXOS', [rec('PLEXOS', 'Spain'), multi], at).share).toBe(1);
  });
});

describe('countriesForToolGold and nextStep', () => {
  it('names the unchecked countries that bring a tool to Gold, largest first', () => {
    const records = [rec('SDDP', 'Brazil'), rec('SDDP', 'Chile'), rec('SDDP', 'Chile'), rec('SDDP', 'Peru'), rec('SDDP', 'Colombia')];
    expect(countriesForToolGold('SDDP', records, at)).toEqual([{ country: 'Chile', projects: 2 }]);
    const c = toolCoverage('SDDP', records, at);
    expect(c.level).toBe('silver');
    expect(nextStep('tool', 'SDDP', c, records, at)).toBe('Gold, Chile checked organization by organization');
  });

  it('asks Gold for an expert review and stale levels for a fresh search', () => {
    expect(nextStep('country', 'Spain', countryCoverage('Spain', at), [], at)).toBe('Diamond, a review by a named expert');
    expect(nextStep('country', 'Spain', countryCoverage('Spain', new Date('2028-03-01')), [], at)).toMatch(/^Gold again/);
    expect(nextStep('country', 'Chile', countryCoverage('Chile', at), [], at)).toMatch(/^Silver, each grid operator/);
  });
});

describe('decisionMakers', () => {
  it('counts the checked decision-makers that took part in a project, not only as the system studied', () => {
    const name = 'Red Eléctrica de España (REE)';
    const took = { tool_name: 'PLEXOS', countries: ['Spain'], organizations: [{ name, role: 'direct_user' }] } as unknown as CatalogueRecord;
    const studied = { tool_name: 'PLEXOS', countries: ['Spain'], organizations: [{ name, role: 'subject_of_study' }] } as unknown as CatalogueRecord;
    const d = decisionMakers('Spain', [took])!;
    expect(d.checked).toBeGreaterThan(10);
    expect(decisionMakers('Spain', [studied])!.withProjects).toBe(0);
    expect(d.withProjects).toBe(1);
    expect(decisionMakers('Chile', [took])).toBeUndefined();
  });
});
