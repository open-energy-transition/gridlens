import BrushDots from '../components/common/BrushDots';
import { useMemo, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CatalogueRecord } from '../types';
import { Link, slug as toolSlug } from '../lib/router';
import { openGrowth } from '../lib/insights';
import { catalogueUpdated, isOpenSource, searchFreshness } from '../lib/tools';
import { formatDate } from '../lib/dates';
import { OPEN_SOURCE, PROPRIETARY } from '../lib/colors';
import AdoptionRanking from '../components/common/AdoptionRanking';
import changelog from '../data/changelog.json';
import PurposeMatrix from '../sections/PurposeMatrix';
import MomentumLicence, { MomentumTools } from '../sections/Momentum';
import Geographic from '../sections/Geographic';
import GridDecisions from '../sections/GridDecisions';
import Builders from '../sections/Builders';
import AskBox from '../components/common/AskBox';
import DotField from '../components/common/DotField';
import { usersOf } from '../lib/orgTypes';
import { TIMELINE_FROM } from '../lib/timeline';

const THIS_YEAR = new Date().getFullYear();

/** One section of the overview. Its chart carries the visible title; the heading here is for the page outline. */
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <>
      <BrushDots wide className="mx-auto" />
      <section id={id} className="scroll-mt-20" aria-labelledby={`${id}-h`}>
        <h2 id={`${id}-h`} className="sr-only">{title}</h2>
        {children}
      </section>
    </>
  );
}

/** How fresh the catalogue is: the latest search, how many tools have had one, and each tool's last search. */
function ToolUpdateStats() {
  const updated = catalogueUpdated();
  const tools = searchFreshness();
  const searched = tools.filter((t) => t.lastSearched);
  if (!updated) return null;
  return (
    <details className="group mt-6 text-sm text-ink-400">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        Latest search <span className="text-ink-100">{formatDate(updated)}</span>
        <span className="mx-2 text-ink-600" aria-hidden="true">·</span>
        <span className="tabular text-ink-100">{searched.length} of {tools.length}</span> tracked tools searched in depth
        <span className="mx-2 text-ink-600" aria-hidden="true">·</span>
        <span className="text-ink-200 underline decoration-ink-600 underline-offset-4 group-open:hidden">Last search per tool</span>
        <span className="hidden text-ink-200 underline decoration-ink-600 underline-offset-4 group-open:inline">Hide</span>
      </summary>
      <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1 sm:grid-cols-3 xl:grid-cols-5">
        {tools.map((t) => (
          <li key={t.name} className="flex justify-between gap-3 border-b border-ink-800/70 py-1 text-xs">
            <Link href={`/tools/${toolSlug(t.name)}`} className="text-ink-200 hover:text-brand-200">{t.name}</Link>
            <span className="tabular text-ink-400">{t.lastSearched ? formatDate(t.lastSearched) : 'not yet'}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function Overview({ catalogue }: { catalogue: CatalogueRecord[] }) {
  // The headline and the dot field cover the same window as the timelines: the last 10 years, dated projects only.
  const recent = useMemo(() => catalogue.filter((r) => r.year && r.year >= TIMELINE_FROM), [catalogue]);
  const facts = useMemo(() => {
    const orgs = new Set(recent.flatMap((r) => usersOf(r.organizations).map((o) => o.name)));
    return {
      projects: recent.length,
      countries: new Set(recent.flatMap((r) => r.countries)).size,
      organizations: orgs.size,
      tools: new Set(recent.map((r) => r.tool_name)).size,
      openTools: new Set(recent.filter((r) => isOpenSource(r.tool_name)).map((r) => r.tool_name)).size,
      open: openGrowth(catalogue, THIS_YEAR - 1),
    };
  }, [catalogue, recent]);
  const updated = catalogueUpdated();

  return (
    <div className="space-y-8 pt-8 md:space-y-10 md:pt-12">
      <div>
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
          <header>
            <h1 className="font-display text-[2.6rem] leading-[1.14] sm:leading-[1.08] text-ink-50 sm:text-6xl 2xl:text-[4.25rem]">
              Which tools model the grid, <span className="dotted italic">who uses them</span>, and for which decisions.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-300">
              GridLens collects public evidence of which energy system models grid operators, utilities, regulators,
              consultancies and researchers use, from PLEXOS to PyPSA.
            </p>
            <AskBox variant="hero" />
            <dl className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-400">
              {[
                [facts.projects.toLocaleString('en'), 'projects'],
                [facts.organizations.toLocaleString('en'), 'organizations'],
                [facts.countries, 'countries'],
                [`${facts.tools}`, `tools, ${facts.openTools} open source`],
              ].map(([v, l]) => (
                <div key={l} className="flex items-baseline gap-1.5">
                  <dd className="font-mono text-base text-ink-50">{v}</dd>
                  <dt>{l}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-1 text-sm text-ink-500">{TIMELINE_FROM}–{THIS_YEAR}{updated && <>, updated {formatDate(updated)}</>}</p>
            {facts.open.count > 0 && (
              <p className="mt-3 text-sm text-ink-400">
                <span className="font-mono text-brand-300">{facts.open.count.toLocaleString('en')}</span> open-source projects in {THIS_YEAR - 1}
                {facts.open.times !== null && <>, {facts.open.times.toFixed(1)}× as many as in {THIS_YEAR - 6}</>}.{' '}
                <a href="#momentum" className="text-ink-200 underline decoration-ink-600 underline-offset-4 hover:decoration-brand-500">See the trend</a>
              </p>
            )}
          </header>
          <figure className="min-w-0">
            <DotField catalogue={recent} className="h-[470px] sm:h-[540px] lg:h-[600px]" />
            <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-400">
              <span className="basis-full text-ink-300">Every project from {TIMELINE_FROM} to {THIS_YEAR}, one dot each, oldest at the centre of its tool’s disc.</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: OPEN_SOURCE }} />Open source</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PROPRIETARY }} />Proprietary</span>
              <span className="flex items-center gap-1.5" title="Larger dots: projects used or commissioned by a grid operator, utility, regulator or ministry.">
                <span className="h-1 w-1 rounded-full bg-ink-300" /><span className="h-1.5 w-1.5 rounded-full bg-ink-300" /><span className="h-2 w-2 rounded-full bg-ink-300" />
                Impact
              </span>
            </figcaption>
          </figure>
        </div>
      </div>

      <BrushDots wide className="mx-auto" />
      <section aria-labelledby="latest-h" className="card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="latest-h" className="font-display text-2xl leading-tight text-ink-50">Latest in the data</h2>
          </div>
          <Link href="/about/changelog" className="text-sm text-ink-300 underline decoration-ink-600 underline-offset-4 hover:text-ink-50">All changes</Link>
        </div>
        <ol className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {(changelog as { date: string; title: string }[]).slice(0, 4).map((e) => (
            <li key={e.title}>
              <p className="font-mono text-xs text-ink-400">{e.date}</p>
              <p className="mt-1 text-sm leading-snug text-ink-200">{e.title}</p>
            </li>
          ))}
        </ol>
        <ToolUpdateStats />
      </section>

      <Section id="adoption" title="Adoption">
        <div className="space-y-8">
          <div id="momentum" className="scroll-mt-20"><MomentumLicence /></div>
          <div id="momentum-tools" className="scroll-mt-20"><MomentumTools /></div>
          <AdoptionRanking />
        </div>
      </Section>
      <Section id="map" title="Where"><Geographic /></Section>
      <Section id="purpose" title="Tools by purpose"><PurposeMatrix /></Section>
      <Section id="decisions" title="Grid decisions"><GridDecisions /></Section>
      <Section id="builders" title="Who builds open source"><Builders /></Section>

      <BrushDots wide className="mx-auto" />
      <nav aria-label="More" className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {[
          { href: '/tools/pypsa', title: 'Tool profiles', text: 'Each tool’s users, decisions, countries, builders and service providers in one place.' },
          { href: '/organizations', title: 'Organizations', text: 'All organizations with the tools they use, filterable by type.' },
          { href: '/about', title: 'Methodology', text: 'Where the evidence comes from, how it is checked, and its limits.' },
        ].map((c) => (
          <Link key={c.href} href={c.href} className="card group block transition-colors hover:border-ink-500">
            <p className="font-display flex items-center gap-2 text-2xl text-ink-50">
              {c.title}<ArrowRight size={18} className="text-ink-500 transition-transform group-hover:translate-x-1 group-hover:text-brand-400" />
            </p>
            <p className="mt-2 text-sm text-ink-400">{c.text}</p>
          </Link>
        ))}
      </nav>
    </div>
  );
}
