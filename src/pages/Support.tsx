import { useMemo } from 'react';
import { ArrowUpRight, Mail } from 'lucide-react';
import BrushDots from '../components/common/BrushDots';
import { OPEN_SOURCE, PROPRIETARY } from '../lib/colors';
import { isOpenSource } from '../lib/tools';
import type { CatalogueRecord } from '../types';
import { LevelDot } from '../components/common/CoverageBadge';
import { checkedCountries, LEVEL_INFO, type Level, countriesForToolGold, countryCoverage, GOLD_SHARE, singleCountry, STALE_MONTHS, toolCoverages } from '../lib/coverage';
import { slug } from '../lib/router';
import Link from '../components/common/Link';
import { REPO } from '../lib/links';
import AboutTabs from './AboutTabs';

const MAIL = 'mailto:info@openenergytransition.org?subject=Support%20GridLens';
/** The same address with what the reader asks about in the subject. */
const mailAbout = (what: string) => `mailto:info@openenergytransition.org?subject=${encodeURIComponent(`Support GridLens: ${what}`)}`;
const ASK = 'inline-flex min-h-9 items-center gap-1 whitespace-nowrap text-xs text-ink-200 underline decoration-ink-600 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500';

const RULES = [
  ['Funding pays for work, not for a level', 'Searches and reviews are funded; the level follows the published rules, whatever the result.'],
  ['No say over the data', 'Every project needs a public source and a quote found on it. Funders do not choose what is found, kept or removed.'],
  ['Named next to the work', 'Funders appear on the country or tool and in the changelog. Vendors may fund countries, not their own tool. Reviewers are named with their affiliation.'],
  ['Who runs GridLens', 'Open Energy Transition, which also develops open-source tools listed here, such as PyPSA. Those tools follow the same rules; reviews by its staff are marked as such.'],
] as const;

const FUNDERS = [
  ['Development banks', 'See which modelling capacity exists in client countries before funding planning studies.'],
  ['Climate foundations', 'See where countries plan with current tools and where capacity building pays off.'],
  ['Governments and regulators', 'Have their country’s planning documented and comparable with others.'],
  ['Tool communities', 'Make a tool’s use complete in the countries where it matters most.'],
] as const;

/** A level's ring and name, inline. */
function Lv({ l, after }: { l: Level; after?: string }) {
  return <span className="inline-flex items-baseline gap-1 text-ink-300"><LevelDot level={l} /><span>{LEVEL_INFO[l].label}{after}</span></span>;
}

/** Supporting GridLens: what funding pays for, where coverage is thin, and the rules that keep levels independent of money. */
export default function Support({ catalogue }: { catalogue: CatalogueRecord[] }) {
  const { thin, toolGaps, ready, checked } = useMemo(() => {
    // Bronze countries with the most projects: much activity, least checked.
    const counts = new Map<string, { projects: number; tools: Set<string> }>();
    for (const r of catalogue) {
      const country = singleCountry(r);
      if (!country || countryCoverage(country).level !== 'bronze') continue;
      const e = counts.get(country) ?? { projects: 0, tools: new Set<string>() };
      e.projects += 1;
      e.tools.add(r.tool_name);
      counts.set(country, e);
    }
    const tools = toolCoverages(catalogue);
    const countries = checkedCountries();
    return {
      thin: [...counts].map(([name, e]) => ({ name, projects: e.projects, tools: e.tools.size })).sort((a, b) => b.projects - a.projects).slice(0, 12),
      toolGaps: tools.filter((t) => t.level === 'silver').map((t) => ({ ...t, gap: countriesForToolGold(t.name, catalogue) })),
      ready: { countries: countries.filter((c) => c.level === 'gold').length, tools: tools.filter((t) => t.level === 'gold').length },
      checked: countries.length,
    };
  }, [catalogue]);

  const packages = [
    {
      title: 'Country upgrade', target: <>→<Lv l="silver" after=", then" /><Lv l="gold" /></>,
      text: 'Every grid operator, utility, regulator, ministry, institute, university and consultancy of a country checked for every tool, then its national plans, development-bank reports and planning bodies. One country or a region.',
      example: thin.slice(0, 4).map((c) => c.name).join(', '),
    },
    {
      title: 'Tool focus', target: <>→<Lv l="gold" /></>,
      text: 'The countries where a tool is used most, checked organization by organization.',
      example: toolGaps.slice(0, 2).map((t) => `${t.name}: ${t.gap.slice(0, 3).map((g) => g.country).join(', ')}`).join(' · '),
    },
    {
      title: 'Expert review', target: <>→<Lv l="diamond" /></>,
      text: 'A named expert checks a Gold country or tool for wrong projects and missing organizations or studies. The fixes go in and the reviewer is listed.',
      example: `${ready.countries} countries and ${ready.tools} tools are Gold`,
    },
    {
      title: 'Keep current', target: 'keeps the level',
      text: `A yearly search. Without one, a level drops one step after ${STALE_MONTHS} months.`,
      example: `${checked} countries and 20 tools searched so far`,
    },
  ];

  return (
    <div>
      <AboutTabs current="/about/support" />
      <h1 className="font-display mt-10 max-w-3xl text-5xl leading-tight text-ink-50">Support GridLens</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">
        GridLens is free and open. You can support it by funding work on the countries and tools you care about: the
        searches and expert reviews that raise their{' '}
        <Link href="/about#coverage" className="text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">coverage level</Link>.
        The independence rules below apply to every supporter.
      </p>
      <a href={MAIL} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink-50 px-5 text-sm font-medium text-ink-950 hover:bg-ink-300">
        <Mail size={16} />Get in touch
      </a>

      <section aria-labelledby="packages-h" className="mt-12">
        <h2 id="packages-h" className="font-display text-3xl text-ink-50">What funding pays for</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {packages.map((p) => (
            <div key={p.title} className="card flex flex-col gap-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-display text-2xl text-ink-50">{p.title}<span className="inline-flex items-center gap-1.5 whitespace-nowrap font-sans text-xs text-ink-500">{p.target}</span></p>
              <p className="text-sm leading-relaxed text-ink-300">{p.text}</p>
              <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-t border-ink-800 pt-3">
                {p.example && <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-400">{p.example}</p>}
                <a href={mailAbout(p.title)} className={ASK}>Ask about this <span aria-hidden="true">→</span></a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="thin-h" className="mt-14 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 id="thin-h" className="font-display text-3xl text-ink-50">Next countries to cover</h2>
          <p className="mt-2 text-sm text-ink-400">Bronze countries with the most projects</p>
          <table className="mt-4 w-full text-sm">
            <thead className="text-xs text-ink-500">
              <tr><th className="py-2 text-left font-normal">Country</th><th className="py-2 text-right font-normal">Projects</th><th className="py-2 text-right font-normal">Tools</th><th className="py-2"><span className="sr-only">Contact</span></th></tr>
            </thead>
            <tbody>
              {thin.map((c) => (
                <tr key={c.name} className="border-t border-ink-800">
                  <td className="py-1.5 text-ink-200">{c.name}</td>
                  <td className="tabular py-1.5 text-right text-ink-300">{c.projects}</td>
                  <td className="tabular py-1.5 text-right text-ink-400">{c.tools}</td>
                  <td className="py-0.5 pl-4 text-right"><a href={mailAbout(`${c.name} country upgrade`)} className={ASK} aria-label={`Ask about ${c.name}`}>Ask <span aria-hidden="true">→</span></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="font-display text-3xl text-ink-50">Tools closest to Gold</h2>
          <p className="mt-2 text-sm text-ink-400">Single-country projects in Silver or Gold countries, and the countries to check next</p>
          <ul className="mt-4 space-y-4 text-sm">
            {toolGaps.map((t) => {
              const pct = Math.round(100 * (t.share ?? 0));
              const tint = isOpenSource(t.name) ? OPEN_SOURCE : PROPRIETARY;
              return (
                <li key={t.name} className="border-t border-ink-800 pt-3">
                  <span className="flex items-baseline justify-between gap-3">
                    <Link href={`/tools/${slug(t.name)}`} className="text-ink-100 hover:underline hover:decoration-brand-500 underline-offset-2">{t.name}</Link>
                    <span className="tabular text-right text-xs text-ink-400"><span className="text-ink-100">{pct}%</span> of projects checked · Gold at {Math.round(100 * GOLD_SHARE)}%</span>
                  </span>
                  <span className="relative mt-2 block h-1.5 rounded-full bg-ink-800" aria-hidden="true">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: `${tint}aa` }} />
                    <span className="absolute -inset-y-1 w-px bg-ink-300" style={{ left: `${100 * GOLD_SHARE}%` }} />
                  </span>
                  <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="min-w-0 flex-1 text-xs text-ink-400">{t.gap.map((g) => `${g.country} ${g.projects} projects`).join(' · ')}</span>
                    <a href={mailAbout(`${t.name} tool focus`)} className={ASK} aria-label={`Ask about ${t.name}`}>Ask <span aria-hidden="true">→</span></a>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section aria-labelledby="rules-h" className="card mt-14">
        <h2 id="rules-h" className="font-display text-3xl text-ink-50">Independence</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
          {RULES.map(([title, text]) => (
            <div key={title} className="border-t border-ink-700 pt-4">
              <p className="font-medium text-ink-100">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="who-h" className="card mt-6">
        <h2 id="who-h" className="font-display text-3xl text-ink-50">Who it helps</h2>
        <dl className="mt-6 grid grid-cols-1 gap-x-10 gap-y-4 text-sm sm:grid-cols-2">
          {FUNDERS.map(([who, why]) => (
            <div key={who}><dt className="font-medium text-ink-100">{who}</dt><dd className="mt-1 text-ink-400">{why}</dd></div>
          ))}
        </dl>
      </section>

      <section className="card mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-display text-2xl text-ink-50">Talk to us</p>
          <p className="mt-1 text-sm text-ink-400">Support work on a country, a region or a tool, or offer a review as an expert.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={MAIL} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink-50 px-4 text-sm font-medium text-ink-950 hover:bg-ink-300"><Mail size={15} />info@openenergytransition.org</a>
          <a href={`${REPO}/issues/new?template=verify_coverage.yml`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink-700 px-4 text-sm text-ink-200 hover:border-ink-500">Review a country or tool <ArrowUpRight size={15} /></a>
        </div>
      </section>
    </div>
  );
}