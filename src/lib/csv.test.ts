import { describe, expect, it } from 'vitest';
import { rowsToCsv, toCsv } from './csv';
import type { CatalogueRecord } from '../types';

describe('chart data as CSV', () => {
  it('writes the columns of the first row and quotes where needed', () => {
    expect(rowsToCsv([{ tool: 'PyPSA', organizations: 376 }, { tool: 'A, B', organizations: 2 }])).toBe('tool,organizations\nPyPSA,376\n"A, B",2');
    expect(rowsToCsv([])).toBe('');
  });
});

describe('projects as CSV', () => {
  it('lists the language models of search and review', () => {
    const r = { organizations: [], sources: [], countries: [], llm_search: ['Qwen4-35B-A3B (local)'], llm_review: ['Qwen4-35B-A3B (local)', 'Claude Opus 5.5'] } as unknown as CatalogueRecord;
    const [header, row] = toCsv([r], ['llm_search', 'llm_review']).split('\n');
    expect(header).toBe('llm_search,llm_review,impact');
    expect(row.startsWith('Qwen4-35B-A3B (local),Qwen4-35B-A3B (local); Claude Opus 5.5,')).toBe(true);
  });
});
