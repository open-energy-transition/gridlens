import { describe, it, expect, vi, afterEach } from 'vitest';
// Read as text: Vite's JSON transform of the 27 MB file takes seconds, JSON.parse a fraction of that.
import catalogueJson from '../data/catalogue.json?raw';
import type { CatalogueRecord } from '../types';
import { parseQuestion, runQuery } from './ask';
import { summarize } from './askAi';

const catalogue = JSON.parse(catalogueJson) as CatalogueRecord[];
const countries = [...new Set(catalogue.flatMap((r) => r.countries))];
const provider = { kind: 'openai' as const, label: 'Test', baseUrl: 'http://localhost:1/v1', model: 'm', apiKey: '' };

afterEach(() => vi.unstubAllGlobals());

describe('summarize', () => {
  it('links citations to found projects and drops invented ones', async () => {
    const reply = 'Regulators mostly commission IRPs [P1]. Another claim [P2][P1]. Made-up claim [P999].';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: reply } }] }))));
    const q = parseQuestion('Which regulators use PLEXOS in Africa?', countries);
    const a = runQuery(catalogue, q);
    const s = await summarize('Which regulators use PLEXOS in Africa?', q, a, provider);
    expect(s.cited.length).toBe(2);
    expect(s.parts.filter((p) => p.ref).map((p) => p.ref)).toEqual([1, 2, 1]);
    expect(s.parts.map((p) => p.text).join('')).not.toContain('P999');
    expect(s.cited.every((r) => a.records.includes(r))).toBe(true);
  });
});
