import { describe, expect, it } from 'vitest';
import { MOVED_PAGES, PAGES, parsePath } from './router';

// Brand files linked from the Cite & media page (public/brand).
const BRAND = import.meta.glob('/public/brand/*.{svg,png,zip}', { query: '?url', import: 'default' });

describe('cite & media page', () => {
  it('lives at /about/cite and the old /about/brand address still opens it', () => {
    expect(parsePath('/about/cite')).toEqual({ page: '/about/cite' });
    expect(parsePath('/about/brand')).toEqual({ page: '/about/cite' });
    expect(parsePath('/about/brand/')).toEqual({ page: '/about/cite' });
    expect(PAGES.find((p) => p.path === '/about/cite')?.title).toBe('Cite & media · GridLens');
  });

  it('has every logo file it links to, light and dark, SVG and PNG, plus the ZIP', () => {
    const files = Object.keys(BRAND).map((f) => f.replace('/public/brand/', ''));
    for (const id of ['lockup', 'icon', 'symbol', 'wordmark'])
      for (const v of ['', '-dark'])
        for (const ext of ['svg', 'png']) expect(files).toContain(`gridlens-${id}${v}.${ext}`);
    expect(files).toContain('gridlens-brand-kit.zip');
  });
});

describe('support page', () => {
  it('lives at /about/support and the old /about/fund address still opens it', () => {
    expect(parsePath('/about/support')).toEqual({ page: '/about/support' });
    expect(parsePath('/about/fund')).toEqual({ page: '/about/support' });
    expect(parsePath('/about/fund/')).toEqual({ page: '/about/support' });
    expect(MOVED_PAGES['/about/fund']).toBe('/about/support');
    const page = PAGES.find((p) => p.path === '/about/support');
    expect(page?.label).toBe('Support GridLens');
    expect(page?.title).toBe('Support GridLens · GridLens');
    expect(PAGES.some((p) => p.label.includes('Fund'))).toBe(false);
  });
});
