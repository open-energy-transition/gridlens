import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { CatalogueRecord } from './types';
import { MOVED_PAGES, PAGES, slug, useRoute } from './lib/router';
import { ChartFiltersProvider } from './lib/chartFilters';
import { TOOLS } from './lib/tools';
import { loadCatalogue, loadDetails } from './lib/catalogueData';
import Shell from './components/layout/Shell';
import Overview from './pages/Overview';
import { readSummary } from './lib/summary';
import { THIS_YEAR } from './lib/timeline';

// The landing page ships with the app; every other page is its own chunk, fetched when visited.
const Tool = lazy(() => import('./pages/Tool'));
const Organizations = lazy(() => import('./pages/Organizations'));
const Projects = lazy(() => import('./pages/Projects'));
const Methodology = lazy(() => import('./pages/Methodology'));
const Changelog = lazy(() => import('./pages/Changelog'));
const Contact = lazy(() => import('./pages/Contact'));
const Support = lazy(() => import('./pages/Support'));
const Legal = lazy(() => import('./pages/Legal'));
const Brand = lazy(() => import('./pages/Brand'));
const Ask = lazy(() => import('./pages/Ask'));

const EMPTY: CatalogueRecord[] = [];
/** The hero's figures and dot field, inlined into the home page at build time (null in dev or when stale). */
const SUMMARY = readSummary(THIS_YEAR);
/** Pages that list sources, quotes or summaries: they wait for the catalogue's details. */
const NEEDS_DETAILS = new Set(['/projects', '/ask']);

function Loading({ what = 'Loading the catalogue…' }: { what?: string }) {
  return <p className="pt-16 text-sm text-ink-400" role="status" aria-live="polite">{what}</p>;
}

export default function App() {
  const route = useRoute();
  // The index first (charts); the details (long texts) after it, at once on pages that list them, otherwise once the
  // browser is idle, so they never hold up the first screen.
  const [catalogue, setCatalogue] = useState<CatalogueRecord[] | null>(null);
  const [details, setDetails] = useState(false);
  const [failed, setFailed] = useState(false);
  const needsDetails = NEEDS_DETAILS.has(route.page);

  useEffect(() => {
    loadCatalogue().then(setCatalogue, () => setFailed(true));
  }, []);

  useEffect(() => {
    if (!catalogue || details) return;
    // A new array of the same records, so every chart recomputes with the texts in (search, examples, downloads).
    // On the overview without a text search only the project rows show texts, and they read the same (now filled-in)
    // record objects: keeping the array spares every chart a recompute (a ~0.4 s task on a slow phone). Elsewhere a
    // new array makes the charts recompute with the texts in (search, quotes, examples).
    const onOverview = route.page === '/' && !new URLSearchParams(window.location.search).get('q');
    const run = () => { loadDetails().then((all) => { if (!onOverview) setCatalogue([...all]); setDetails(true); }, () => {}); };
    if (needsDetails) { run(); return; }
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 1500);
    return () => window.clearTimeout(id);
  }, [catalogue, details, needsDetails, route.page]);

  // An old address (/about/fund) shows its new page; the address bar is updated to the new path.
  useEffect(() => {
    const to = MOVED_PAGES[window.location.pathname.replace(/\/+$/, '')];
    if (to) window.history.replaceState(window.history.state, '', to + window.location.search + window.location.hash);
  }, [route]);

  useEffect(() => {
    const tool = TOOLS.find((t) => slug(t.name) === route.tool)?.name;
    document.title = tool ? `${tool} · GridLens` : PAGES.find((p) => p.path === route.page)?.title ?? PAGES[0].title;
  }, [route]);

  // A link to a section (#momentum) can only land once the charts are there.
  const loaded = !!catalogue;
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (loaded && id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  }, [loaded]);

  const page = (node: (c: CatalogueRecord[]) => ReactNode, wait = false) =>
    failed ? <Loading what="The catalogue could not be loaded. Please reload the page." />
      : !catalogue || (wait && !details) ? <Loading /> : node(catalogue);

  return (
    <ChartFiltersProvider catalogue={catalogue ?? EMPTY}>
      <Shell route={route}>
        <div key={route.page + (route.tool ?? '')}>
          <Suspense fallback={<Loading what="Loading…" />}>
            {/* The overview draws its hero (headline, Ask box, stats frame) before the data is in. */}
            {route.page === '/' && <Overview catalogue={catalogue} summary={SUMMARY} />}
            {route.page === '/tools' && page(() => <Tool tool={route.tool} />)}
            {route.page === '/organizations' && page(() => <Organizations />)}
            {route.page === '/projects' && page(() => <Projects />, true)}
            {route.page === '/ask' && page((c) => <Ask catalogue={c} />, true)}
            {route.page === '/about' && page((c) => <Methodology catalogue={c} />)}
            {route.page === '/about/changelog' && <Changelog />}
            {route.page === '/about/support' && page((c) => <Support catalogue={c} />)}
            {route.page === '/about/contact' && <Contact />}
            {route.page === '/about/legal' && <Legal />}
            {route.page === '/about/brand' && <Brand />}
          </Suspense>
        </div>
      </Shell>
    </ChartFiltersProvider>
  );
}
