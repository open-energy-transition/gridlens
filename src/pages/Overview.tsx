import BrushDots from '../components/common/BrushDots';
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CatalogueRecord } from '../types';
import { slug as toolSlug } from '../lib/router';
import Link from '../components/common/Link';
import { catalogueUpdated } from '../lib/tools';
import { checkedCountries, countByLevel, LEVEL_INFO, LEVELS, toolCoverages, type Level } from '../lib/coverage';
import { LevelDot } from '../components/common/CoverageBadge';
import { formatDate } from '../lib/dates';
import { OPEN_SOURCE, PROPRIETARY, swatch } from '../lib/colors';
import AdoptionRanking from '../components/common/AdoptionRanking';
import changelog from '../data/changelog.json';
import PurposeMatrix from '../sections/PurposeMatrix';
import MomentumLicence, { MomentumTools } from '../sections/Momentum';
import Geographic from '../sections/Geographic';
import GridDecisions from '../sections/GridDecisions';
import Builders from '../sections/Builders';
import AskBox from '../components/common/AskBox';
import DotField from '../components/common/DotField';
import { heroFacts, recentProjects, summaryRecords, type Summary } from '../lib/summary';
import { TIMELINE_FROM } from '../lib/timeline';
import HeroStats from '../components/common/HeroStats';
import { unitLabel } from '../lib/dots';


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

/** The latest search, and how thoroughly each tool and each country has been searched (coverage levels). */
function CoverageStats({ catalogue }: { catalogue: CatalogueRecord[] }) {
  const updated = catalogueUpdated();
  const tools = useMemo(() => toolCoverages(catalogue), [catalogue]);
  const countries = checkedCountries();
  if (!updated) return null;
  const counts = (items: { level: Level }[]) => countByLevel(items).reverse().map(({ level, count }) => (
    <span key={level} className="ml-2 whitespace-nowrap">
      <LevelDot level={level} className="mr-1.5" /><span className="tabular text-ink-100">{count}</span> {LEVEL_INFO[level].label}
    </span>
  ));
  // One list per level, A–Z, under a "Gold · 16" heading, so the level does not rest on colour alone.
  const grouped = <T extends { name: string; level: Level }>(items: T[], row: (i: T) => ReactNode) =>
    [...LEVELS].reverse().filter((l) => items.some((i) => i.level === l)).map((l) => {
      const of = items.filter((i) => i.level === l).sort((x, y) => x.name.localeCompare(y.name));
      return (
        <div key={l} className="mt-3">
          <p className="flex items-baseline gap-2 text-xs text-ink-300"><LevelDot level={l} />{LEVEL_INFO[l].label}<span className="tabular text-ink-500">{of.length}</span></p>
          <ul className="mt-1 grid grid-cols-2 gap-x-6 sm:grid-cols-3">{of.map((i) => <li key={i.name} className="truncate border-b border-ink-800/70 py-1 text-xs text-ink-200">{row(i)}</li>)}</ul>
        </div>
      );
    });
  const sep = <span className="mx-2 text-ink-600" aria-hidden="true">·</span>;
  return (
    <details className="group mt-6 text-sm text-ink-400">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="inline-block">Latest search <span className="text-ink-100">{formatDate(updated)}</span></span>{sep}
        <span className="inline-block">Tools{counts(tools)}</span>{sep}
        <span className="inline-block">Countries{counts(countries)}</span>{sep}
        <span className="inline-block text-ink-200 underline decoration-ink-600 underline-offset-4 group-open:hidden">Coverage per tool and country</span>
        <span className="hidden text-ink-200 underline decoration-ink-600 underline-offset-4 group-open:inline-block">Hide</span>
      </summary>
      <div className="mt-2 grid gap-x-10 lg:grid-cols-2">
        <div>{grouped(tools, (t) => <Link href={`/tools/${toolSlug(t.name)}`} className="hover:underline hover:decoration-brand-500 underline-offset-2">{t.name}</Link>)}</div>
        <div>
          {grouped(countries, (c) => c.name)}
          <p className="mt-3 text-xs text-ink-500">Every other country: Bronze.{' '}
            <Link href="/about#coverage" className="whitespace-nowrap text-ink-300 underline decoration-ink-600 underline-offset-4 hover:text-ink-50">How the levels work</Link>{sep}
            <Link href="/about/support" className="whitespace-nowrap text-ink-300 underline decoration-ink-600 underline-offset-4 hover:text-ink-50">Support GridLens</Link></p>
        </div>
      </div>
    </details>
  );
}

const NONE: CatalogueRecord[] = [];

/**
 * The overview. Until the catalogue is in (`null`), the hero is drawn from the summary inlined into the page (stats
 * and dot field; also prerendered into the HTML at build time), or with empty placeholders without one; nothing below.
 */
export default function Overview({ catalogue: loaded, summary = null }: { catalogue: CatalogueRecord[] | null; summary?: Summary | null }) {
  const catalogue = loaded ?? NONE;
  // The headline and the dot field cover the same window as the timelines: the last 10 years, dated projects only.
  const recent = useMemo(() => recentProjects(catalogue, TIMELINE_FROM), [catalogue]);
  const facts = useMemo(() => (loaded ? heroFacts(catalogue, recent, THIS_YEAR) : summary?.facts ?? null), [loaded, catalogue, recent, summary]);
  // Before the index: the same field drawn from the summary's stand-ins (not interactive yet).
  const standIns = useMemo(() => (summary ? summaryRecords(summary) : []), [summary]);
  const updated = catalogueUpdated();
  // What one hero dot stands for: picked by the field from its size (4 while that gives pleasant dots).
  const [heroUnit, setHeroUnit] = useState(4);

  return (
    <div className="space-y-8 pt-8 md:space-y-10 md:pt-12">
      <div>
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
          <header className="lg:sticky lg:top-24 lg:pt-16">
            <h1 className="font-display text-[2.6rem] leading-[1.14] sm:leading-[1.08] text-ink-50 sm:text-6xl 2xl:text-[4.25rem]">
              Which tools model the grid, <span className="dotted headline-em">who uses them</span>, and for which decisions.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-300 md:max-w-none lg:max-w-xl">
              GridLens collects public evidence of the energy system models used by grid operators, utilities,
              regulators, consultancies and researchers.
            </p>
            <AskBox variant="hero" />
            {/* What GridLens tracks: right after the intro and the question box, before the dot clouds, at every width. */}
            <HeroStats facts={facts} fromYear={TIMELINE_FROM} toYear={THIS_YEAR} updated={updated ? formatDate(updated) : undefined} />
          </header>
          <div className="min-w-0">
          <figure>
            <DotField catalogue={loaded ? recent : standIns} interactive={!!loaded} onUnit={setHeroUnit} className="h-[470px] sm:h-[540px] lg:h-[600px]" />
            <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-400">
              <span className="basis-full text-ink-300">Every project from {TIMELINE_FROM} to {THIS_YEAR}, {unitLabel(heroUnit, 'project')}, oldest at the centre of its tool’s disc.</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={swatch(OPEN_SOURCE)} />Open source</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={swatch(PROPRIETARY)} />Proprietary</span>
              <span className="flex items-center gap-1.5" title="Larger dots: projects used or commissioned by a grid operator, utility, regulator or ministry.">
                <span className="h-1 w-1 rounded-full bg-ink-300" /><span className="h-1.5 w-1.5 rounded-full bg-ink-300" /><span className="h-2 w-2 rounded-full bg-ink-300" />
                Impact
              </span>
            </figcaption>
          </figure>
          </div>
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
          {(changelog as { date: string; title: string; tag: string }[]).filter((e) => e.tag !== 'method').slice(0, 4).map((e) => (
            <li key={e.title}>
              <p className="font-mono text-xs text-ink-400">{e.date}</p>
              <p className="mt-1 text-sm leading-snug text-ink-200">{e.title}</p>
            </li>
          ))}
        </ol>
        {loaded && <CoverageStats catalogue={catalogue} />}
      </section>

      {loaded && <>
      <Section id="adoption" title="Adoption">
        <div className="space-y-8">
          <div id="momentum" className="scroll-mt-20"><MomentumLicence /></div>
          <div id="momentum-tools" className="scroll-mt-20"><MomentumTools /></div>
          <AdoptionRanking />
        </div>
      </Section>
      <Section id="map" title="Where"><Geographic /></Section>
      <Section id="purpose" title="Tools by purpose"><PurposeMatrix /></Section>
      <Section id="decisions" title="Decisions"><GridDecisions /></Section>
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
      </>}
    </div>
  );
}
