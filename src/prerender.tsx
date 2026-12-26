// Build-time only (vite.config.ts `spa-routes`): the summary inlined into the home page and the home page's first
// screen as HTML, so the headline, the stats and the frame of the dot field paint before the JavaScript has run.
// It renders the same tree as App with the catalogue still loading; the client then replaces it (createRoot).
import { renderToString } from 'react-dom/server';
import type { CatalogueRecord } from './types';
import { ChartFiltersProvider } from './lib/chartFilters';
import Shell from './components/layout/Shell';
import Overview from './pages/Overview';
import { buildSummary, type Summary } from './lib/summary';
import { THIS_YEAR, TIMELINE_FROM } from './lib/timeline';

export function summarize(catalogue: CatalogueRecord[]): Summary {
  return buildSummary(catalogue, THIS_YEAR, TIMELINE_FROM);
}

const NONE: CatalogueRecord[] = [];

export function renderHome(summary: Summary): string {
  return renderToString(
    <ChartFiltersProvider catalogue={NONE}>
      <Shell route={{ page: '/' }}>
        <div>
          <Overview catalogue={null} summary={summary} />
        </div>
      </Shell>
    </ChartFiltersProvider>,
  );
}
