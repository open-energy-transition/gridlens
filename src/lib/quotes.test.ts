import { describe, expect, it } from 'vitest';
import { isEnglish, isQuotable, namesTool, pickQuote, quoteOrder, quoteOf } from './quotes';
import type { CatalogueRecord } from '../types';

const GOOD = 'The transmission plan was prepared with a PyPSA model of the national grid at hourly resolution for 2030 and 2040.';

function rec(over: Partial<CatalogueRecord> & { quote?: string } = {}): CatalogueRecord {
  const { quote = GOOD, ...rest } = over;
  return {
    project_id: 'P-1', tool_name: 'PyPSA', year: 2025, project_title: 'National transmission plan 2040',
    organizations: [{ name: 'Grid Co', role: 'direct_user', institution_category: 'utility_tso', country_label: 'Chile' }],
    countries: ['Chile'],
    sources: [{ title: 'Plan', date: '2025', link: 'https://example.org/plan', quote, source_type: 'report' }],
    exact_snippet_or_quote: quote,
    ...rest,
  } as CatalogueRecord;
}

describe('isQuotable', () => {
  it('accepts a dated project whose quote names the tool', () => {
    expect(isQuotable(rec())).toBe(true);
    expect(quoteOf(rec())).toBe(GOOD);
  });

  it('wants 80 to 300 characters', () => {
    expect(isQuotable(rec({ quote: 'We used PyPSA for the plan.' }))).toBe(false);
    expect(isQuotable(rec({ quote: `PyPSA ${'was used for the study and '.repeat(12)}more.` }))).toBe(false);
    expect(isQuotable(rec({ quote: `PyPSA ${'x'.repeat(73)}.` }))).toBe(true);
    expect(isQuotable(rec({ quote: `PyPSA ${'x'.repeat(293)}.` }))).toBe(true);
    expect(isQuotable(rec({ quote: `PyPSA ${'x'.repeat(294)}.` }))).toBe(false);
  });

  it('wants the tool named in the quote', () => {
    expect(isQuotable(rec({ quote: GOOD.replace('PyPSA', 'open-source') }))).toBe(false);
    expect(isQuotable(rec({ tool_name: 'PLEXOS' }))).toBe(false);
  });

  it('wants a year, a real title, a source link and a using organization', () => {
    expect(isQuotable(rec({ year: null }))).toBe(false);
    expect(isQuotable(rec({ project_title: '' }))).toBe(false);
    expect(isQuotable(rec({ project_title: 'plan_final_v2.pdf' }))).toBe(false);
    expect(isQuotable(rec({ project_title: 'FINAL REPORT' }))).toBe(false);
    expect(isQuotable(rec({ project_title: 'PowerPoint Presentation' }))).toBe(false);
    expect(isQuotable(rec({ sources: [{ title: 'Plan', date: '', link: '', quote: GOOD, source_type: 'report' }] }))).toBe(false);
    expect(isQuotable(rec({ organizations: [{ name: 'Grid Co', role: 'subject_of_study', institution_category: 'utility_tso', country_label: 'Chile' }] }))).toBe(false);
  });

  it('leaves out stitched quotes, fragments and other scripts', () => {
    expect(isQuotable(rec({ quote: GOOD.replace(' of the ', ' ... of the ') }))).toBe(false);
    expect(isQuotable(rec({ quote: `two system models (${GOOD})` }))).toBe(false);
    expect(isQuotable(rec({ quote: GOOD.replace(/\.$/, ', as follows:') }))).toBe(false);
    expect(isQuotable(rec({ quote: GOOD.replace('PyPSA', '**PyPSA**') }))).toBe(false);
    expect(isQuotable(rec({ quote: GOOD.replace('PyPSA', 'PyPSA (https://pypsa.org)') }))).toBe(false);
    expect(isQuotable(rec({ quote: 'Version 1.0 of PyPSA-IMG, the open optimisation model accompanying the paper: Wafad, A.' }))).toBe(false);
    expect(isQuotable(rec({ quote: `${GOOD} 基于动态碳配额分配的大型城市脱碳路径优化方法` }))).toBe(false);
    expect(isQuotable(rec({ quote: `Para el análisis se utilizó PyPSA, con resolución horaria, en la planificación de la expansión de la transmisión.` }))).toBe(true);
  });
});

describe('namesTool', () => {
  it('does not take common words for LEAP or TIMES', () => {
    expect(namesTool('LEAP', 'a leap forward')).toBe(false);
    expect(namesTool('LEAP', 'the LEAP model')).toBe(true);
    expect(namesTool('TIMES', 'three times as much')).toBe(false);
    expect(namesTool('TIMES', 'the TIMES-Ireland model')).toBe(true);
  });
  it('knows the usual spellings', () => {
    expect(namesTool('PSS/E', 'studied in PSS®E')).toBe(true);
    expect(namesTool('PowerFactory', 'DIgSILENT Power Factory')).toBe(true);
    expect(namesTool('PLEXOS', 'the Plexos model')).toBe(true);
  });
});

describe('quoteOrder', () => {
  const tools = ['PyPSA', 'PLEXOS', 'LEAP'];
  const quote = (tool: string) => GOOD.replace('PyPSA', tool);
  const records = tools.flatMap((tool, t) => Array.from({ length: 6 - t * 2 }, (_, i) =>
    rec({ project_id: `${tool}-${i}`, tool_name: tool, year: 2026 - i * 2, quote: quote(tool) })));
  const ids = (rs: CatalogueRecord[]) => rs.map((r) => r.project_id);

  it('is the same for the same seed, whatever the order of the data', () => {
    expect(ids(quoteOrder(records, 7, 2026))).toEqual(ids(quoteOrder(records, 7, 2026)));
    expect(ids(quoteOrder([...records].reverse(), 7, 2026))).toEqual(ids(quoteOrder(records, 7, 2026)));
  });

  it('differs between seeds and starts with every tool at some point', () => {
    const firsts = new Set(Array.from({ length: 40 }, (_, seed) => quoteOrder(records, seed, 2026)[0].tool_name));
    expect([...firsts].sort()).toEqual([...tools].sort());
  });

  it('holds every quotable project once and nothing else', () => {
    const order = quoteOrder([...records, rec({ project_id: 'undated', year: null })], 3, 2026);
    expect(ids(order).sort()).toEqual(ids(records).sort());
  });

  it('lets the tools take turns', () => {
    const order = quoteOrder(records, 11, 2026);
    expect(new Set(order.slice(0, 3).map((r) => r.tool_name)).size).toBe(3);
    expect(new Set(order.slice(3, 6).map((r) => r.tool_name)).size).toBe(3);
  });

  it('shows a tool’s last five years before its older quotes', () => {
    for (const seed of [1, 2, 3]) {
      const own = quoteOrder(records, seed, 2026).filter((r) => r.tool_name === 'PyPSA').map((r) => r.year!);
      // 2026, 2024, 2022 are recent in 2026; 2020, 2018, 2016 are not.
      expect(Math.min(...own.slice(0, 3))).toBe(2022);
      expect(Math.max(...own.slice(3))).toBe(2020);
    }
  });

  it('shows English quotes before other languages, within recent and within older', () => {
    const spanish = 'Para el análisis se utilizó PyPSA, con resolución horaria, en la planificación de la expansión de la transmisión.';
    const mixed = [
      rec({ project_id: 'es-new', year: 2025, quote: spanish }),
      rec({ project_id: 'en-new', year: 2024 }),
      rec({ project_id: 'es-old', year: 2015, quote: spanish }),
      rec({ project_id: 'en-old', year: 2012 }),
    ];
    for (const seed of [1, 2, 3]) expect(ids(quoteOrder(mixed, seed, 2026))).toEqual(['en-new', 'es-new', 'en-old', 'es-old']);
    expect(isEnglish(GOOD)).toBe(true);
    expect(isEnglish(spanish)).toBe(false);
  });
});

describe('pickQuote', () => {
  const order = ['a', 'b', 'c'].map((id) => rec({ project_id: id }));
  it('starts at the first quote and moves on to the next, round and round', () => {
    expect(pickQuote(order)!.current.project_id).toBe('a');
    expect(pickQuote(order)!.next.project_id).toBe('b');
    expect(pickQuote(order, 'c')!.next.project_id).toBe('a');
  });
  it('shows the quote a link names, or the first when it is not there', () => {
    expect(pickQuote(order, 'b')!.current.project_id).toBe('b');
    expect(pickQuote(order, 'gone')!.current.project_id).toBe('a');
    expect(pickQuote([])).toBeNull();
  });
});
