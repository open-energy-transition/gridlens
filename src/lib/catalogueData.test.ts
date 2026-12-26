import { describe, expect, it, vi } from 'vitest';

vi.mock('virtual:catalogue', () => ({ INDEX_URL: '/i.json', DETAILS_URL: '/d.json', COUNT: 2 }));

describe('catalogue split', () => {
  it('gives missing detail fields empty values and merges details into the same objects', async () => {
    const { withDetailDefaults, mergeDetails } = await import('./catalogueData');
    const r = withDetailDefaults({ project_id: 'p1', tool_name: 'PyPSA' });
    expect(r.sources).toEqual([]);
    expect(r.summary).toBe('');
    expect(r.tool_name).toBe('PyPSA');
    const list = [r] as never[];
    mergeDetails(list, [{ summary: 'A study', sources: [{ link: 'https://x' }] } as never]);
    expect(r.summary).toBe('A study');
    expect(r.sources).toHaveLength(1);
  });

  it('every record field is either in the index or a detail field', async () => {
    const { DETAIL_FIELDS } = await import('./catalogueData');
    const rows = (await import('../data/catalogue.json')).default as Record<string, unknown>[];
    const keys = new Set(rows.slice(0, 200).flatMap((r) => Object.keys(r)));
    expect(DETAIL_FIELDS.every((f) => keys.has(f) || f === 'official_website')).toBe(true);
  }, 30_000); // imports the 11 MB catalogue, slow while other test files parse it too

  it('loads the index, then the details into the same records', async () => {
    const body = (url: string) => (url === '/i.json' ? [{ project_id: 'a' }] : [{ notes: 'n' }]);
    const fetchMock = vi.fn(async (url: string) => ({ ok: true, json: async () => body(url), text: async () => JSON.stringify(body(url)) }));
    vi.stubGlobal('fetch', fetchMock);
    const { loadCatalogue, loadDetails, detailsReady } = await import('./catalogueData');
    const idx = await loadCatalogue();
    expect(idx[0].notes).toBe('');
    expect(detailsReady()).toBe(false);
    const full = await loadDetails();
    expect(full[0]).toBe(idx[0]);
    expect(idx[0].notes).toBe('n');
    expect(detailsReady()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
});
