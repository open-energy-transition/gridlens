import { useMemo } from 'react';
import { ArrowUpRight, Mail } from 'lucide-react';
import BrushDots from '../components/common/BrushDots';
import { OPEN_SOURCE, PROPRIETARY } from '../lib/colors';
import { isOpenSource } from '../lib/tools';
import type { CatalogueRecord } from '../types';
import { checkedCountries, countriesForToolGold, countryCoverage, GOLD_SHARE, singleCountry, STALE_MONTHS, toolCoverages } from '../lib/coverage';
import { Link, slug } from '../lib/router';
import AboutTabs from './AboutTabs';

const REPO = 'https://github.com/open-energy-transition/gridlens';
const MAIL = 'mailto:info@openenergytransition.org?subject=GridLens%20coverage';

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

/** What funding pays for, where coverage is thin, and the rules that keep levels independent of money. */
export default function FundCoverage({ catalogue }: { catalogue: CatalogueRecord[] }) {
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
      title: 'Country upgrade', target: '→ Silver, then Gold',
      text: 'Every grid operator, utility, regulator, ministry, institute, university and consultancy of a country checked for every tool, then its national plans, development-bank reports and planning bodies. One country or a region.',
      example: thin.slice(0, 4).map((c) => c.name).join(', '),
    },
    {
      title: 'Tool focus', target: '→ Gold',
      text: 'The countries where a tool is used most, checked organization by organization.',
      example: toolGaps.slice(0, 2).map((t) => `${t.name}: ${t.gap.slice(0, 3).map((g) => g.country).join(', ')}`).join(' · '),
    },
    {
      title: 'Expert review', target: '→ Diamond',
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
      <AboutTabs current="/about/fund" />
      <h1 className="font-display mt-10 max-w-3xl text-5xl leading-tight text-ink-50">Fund coverage</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">
        GridLens is free and open. Funding pays for the searches and expert reviews that raise a country’s or a tool’s{' '}
        <Link href="/about#coverage" className="text-brand-300 hover:text-brand-200">coverage level</Link>.
      </p>

      <section aria-labelledby="packages-h" className="mt-12">
        <h2 id="packages-h" className="font-display text-3xl text-ink-50">What funding pays for</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {packages.map((p) => (
            <div key={p.title} className="card flex flex-col gap-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-display text-2xl text-ink-50">{p.title}<span className="font-sans text-xs text-ink-500">{p.target}</span></p>
              <p className="text-sm leading-relaxed text-ink-300">{p.text}</p>
              {p.example && <p className="mt-auto border-t border-ink-800 pt-3 text-xs leading-relaxed text-ink-400">{p.example}</p>}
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
              <tr><th className="py-2 text-left font-normal">Country</th><th className="py-2 text-right font-normal">Projects</th><th className="py-2 text-right font-normal">Tools</th></tr>
            </thead>
            <tbody>
              {thin.map((c) => (
                <tr key={c.name} className="border-t border-ink-800">
                  <td className="py-1.5 text-ink-200">{c.name}</td>
                  <td className="tabular py-1.5 text-right text-ink-300">{c.projects}</td>
                  <td className="tabular py-1.5 text-right text-ink-400">{c.tools}</td>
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
                    <Link href={`/tools/${slug(t.name)}`} className="text-ink-100 hover:text-brand-200">{t.name}</Link>
                    <span className="tabular text-xs text-ink-400"><span className="text-ink-100">{pct}%</span> · needs {Math.round(100 * GOLD_SHARE)}%</span>
                  </span>
                  <span className="relative mt-2 block h-1.5 rounded-full bg-ink-800" aria-hidden="true">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: `${tint}aa` }} />
                    <span className="absolute -inset-y-1 w-px bg-ink-300" style={{ left: `${100 * GOLD_SHARE}%` }} />
                  </span>
                  <span className="mt-2 block text-xs text-ink-400">{t.gap.map((g) => `${g.country} ${g.projects} projects`).join(' · ')}</span>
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
          <p className="mt-1 text-sm text-ink-400">Fund a country, a region or a tool, or offer a review as an expert.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={MAIL} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink-50 px-4 text-sm font-medium text-ink-950 hover:bg-white"><Mail size={15} />info@openenergytransition.org</a>
          <a href={`${REPO}/issues/new?template=verify_coverage.yml`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink-700 px-4 text-sm text-ink-200 hover:border-ink-500">Review a country or tool <ArrowUpRight size={15} /></a>
        </div>
      </section>
    </div>
  );
}
