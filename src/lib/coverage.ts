import coverage from '../data/coverage.json';
import type { CatalogueRecord } from '../types';
import { TOOLS } from './tools';

/** How thoroughly a country or a tool has been searched, lowest first. */
export type Level = 'bronze' | 'silver' | 'gold' | 'diamond';
export const LEVELS: Level[] = ['bronze', 'silver', 'gold', 'diamond'];

/**
 * Metal colours on the dark card (#1c1c1c), all >= 5:1 so the letter reads: copper Bronze, cool Silver, a pale yellow
 * Gold (lighter and less orange than the proprietary amber #F2A900, drawn with a highlight gradient so it reads as metal)
 * and a pale cyan Diamond with a white sparkle. `ring`: the gradient stops of the metal ring (light, base, shade).
 */
export const LEVEL_INFO: Record<Level, { label: string; color: string; ring?: [string, string, string]; country: string; tool: string }> = {
  bronze: {
    label: 'Bronze', color: '#C47A3D', ring: ['#E6A46A', '#C47A3D', '#A86532'],
    country: 'Covered by the worldwide searches for each tool.',
    tool: 'Searched worldwide in many languages.',
  },
  silver: {
    label: 'Silver', color: '#C9CED6', ring: ['#EEF1F5', '#C9CED6', '#9AA1AC'],
    country: 'Every major grid operator, utility, regulator, ministry, research institute, university and consultancy checked for every tool, then sources re-checked by a second reviewer.',
    tool: 'Plus a deep dive through the tool’s own channels: vendor or developer case studies, publication lists, user groups and known users.',
  },
  gold: {
    label: 'Gold', color: '#E8C547', ring: ['#FFF3B8', '#E8C547', '#B38A22'],
    country: 'Plus every edition of the main plans, funders’ libraries, open leads followed up and a deep dive into each major planning body.',
    tool: 'Plus at least half of its single-country projects are in countries checked organization by organization (Silver or Gold).',
  },
  diamond: {
    label: 'Diamond', color: '#9EE6F0',
    country: 'Plus reviewed by a named expert.',
    tool: 'Plus reviewed by a named expert; a commercial vendor does not review its own tool.',
  },
};

/**
 * Coverage map fills: each metal mixed into the card grey, more coverage = lighter (L* 35 / 56 / 71 / 87, ~15 apart),
 * so the levels stay apart by lightness alone under colour-vision deficiencies. Bronze stays faint.
 */
export const LEVEL_MAP_FILL: Record<Level, string> = { bronze: '#704b2c', silver: '#84878c', gold: '#c9ac41', diamond: '#9ee6f0' };

/** A level drops one step when its last search is older than this. */
export const STALE_MONTHS = 12;
/** Share of a tool's single-country projects that must lie in Silver or Gold countries for Gold. */
export const GOLD_SHARE = 0.5;

interface CountryEntry {
  level: 'silver' | 'gold';
  organizations: number;
  searched: string;
  /** Grid operators, utilities, regulators and ministries checked one by one (catalogue spelling where found). */
  decision_makers?: string[];
}
export interface Review { kind: 'country' | 'tool'; name: string; by: string; affiliation: string; date: string; link?: string }
export interface Funding { kind: 'country' | 'tool'; name: string; funder: string; year: number; work: string; link?: string }
const DATA = coverage as {
  countries: Record<string, CountryEntry>;
  tools: Record<string, { deep_dive?: string }>;
  verified: Review[];
  funding: Funding[];
};

export interface Coverage {
  level: Level;
  /** Day (YYYY-MM-DD) of the search the level rests on; absent for Bronze countries. */
  searched?: string;
  /** Lowered one step because `searched` is older than STALE_MONTHS. */
  stale: boolean;
  verified?: Review;
  /** Who paid for coverage work, newest first. */
  funding: Funding[];
  /** Countries: organizations checked one by one. */
  organizations?: number;
  /** Tools: share of single-country projects in Silver or Gold countries. */
  share?: number;
}

function monthsSince(day: string, now: Date) {
  const d = new Date(`${day}T00:00:00Z`);
  return (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + now.getUTCMonth() - d.getUTCMonth();
}

function settle(level: Level, searched: string | undefined, verified: Review | undefined, now: Date): Pick<Coverage, 'level' | 'stale'> {
  if (verified && level === 'gold') level = 'diamond';
  const date = verified?.date ?? searched;
  const stale = level !== 'bronze' && !!date && monthsSince(date, now) > STALE_MONTHS;
  return { level: stale ? LEVELS[LEVELS.indexOf(level) - 1] : level, stale };
}

const reviewOf = (kind: Review['kind'], name: string) => DATA.verified.find((v) => v.kind === kind && v.name === name);

/** Who paid for coverage work on a country or tool, newest first. */
export function fundingOf(kind: Funding['kind'], name: string) {
  return DATA.funding.filter((f) => f.kind === kind && f.name === name).sort((a, b) => b.year - a.year);
}

/** Coverage of a country (its `country_label`); countries without an organization-by-organization pass are Bronze. */
export function countryCoverage(country: string, now = new Date()): Coverage {
  const e = DATA.countries[country];
  const funding = fundingOf('country', country);
  if (!e) return { level: 'bronze', stale: false, funding };
  const verified = reviewOf('country', country);
  return { ...settle(e.level, e.searched, verified, now), searched: e.searched, organizations: e.organizations, verified, funding };
}

/** The countries checked organization by organization, best first. */
export function checkedCountries(now = new Date()) {
  return Object.keys(DATA.countries)
    .map((name) => ({ name, ...countryCoverage(name, now) }))
    .sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || a.name.localeCompare(b.name));
}

const checked = (c: string, now: Date) => countryCoverage(c, now).level !== 'bronze';

/** Country labels that name no single country (generic test systems, seas, regions): left out of coverage shares. */
const NOT_A_COUNTRY = /^(Not specified|Multi-country|World|Global|Europe|ASEAN|North Africa|North Sea( region)?|Baltic Sea [Rr]egion)$/;
/** The one country a project is about, if it names exactly one real country. */
export const singleCountry = (r: CatalogueRecord) => (r.countries?.length === 1 && !NOT_A_COUNTRY.test(r.countries[0]) ? r.countries[0] : undefined);

/** Coverage of a tool, from its searches and where its single-country projects are. */
export function toolCoverage(tool: string, records: CatalogueRecord[], now = new Date()): Coverage {
  const single = records.flatMap((r) => (r.tool_name === tool && singleCountry(r) ? [singleCountry(r)!] : []));
  const share = single.length ? single.filter((c) => checked(c, now)).length / single.length : 0;
  const deep = DATA.tools[tool]?.deep_dive;
  const searched = [TOOLS.find((t) => t.name === tool)?.last_searched, deep].filter(Boolean).sort().at(-1);
  const level: Level = !deep ? 'bronze' : share >= GOLD_SHARE ? 'gold' : 'silver';
  const verified = reviewOf('tool', tool);
  return { ...settle(level, searched, verified, now), searched, share, verified, funding: fundingOf('tool', tool) };
}

/** Every tracked tool with its coverage, best first, then by name. */
export function toolCoverages(records: CatalogueRecord[], now = new Date()) {
  return TOOLS.map((t) => ({ name: t.name, ...toolCoverage(t.name, records, now) }))
    .sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || a.name.localeCompare(b.name));
}

/** How many items sit at each level. */
export function countByLevel(items: { level: Level }[]) {
  return LEVELS.map((level) => ({ level, count: items.filter((i) => i.level === level).length })).filter((x) => x.count);
}

/**
 * Decision-makers (grid operators, utilities, regulators, ministries) checked one by one in a country, and how many
 * have at least one project they took part in (not only as the system studied). Undefined when no list was kept.
 */
export function decisionMakers(country: string, records: CatalogueRecord[]) {
  const names = DATA.countries[country]?.decision_makers;
  if (!names?.length) return undefined;
  const active = new Set(records.flatMap((r) => r.organizations.filter((o) => o.role !== 'subject_of_study').map((o) => o.name)));
  const without = names.filter((n) => !active.has(n));
  return { checked: names.length, withProjects: names.length - without.length, without };
}

/**
 * The Bronze countries holding most of a tool's single-country projects, in the order that brings the tool to Gold
 * fastest once they are checked organization by organization; empty when it already has the share.
 */
export function countriesForToolGold(tool: string, records: CatalogueRecord[], now = new Date()) {
  const unchecked = new Map<string, number>();
  let inChecked = 0;
  let total = 0;
  for (const r of records) {
    const c = r.tool_name === tool ? singleCountry(r) : undefined;
    if (!c) continue;
    total += 1;
    if (checked(c, now)) inChecked += 1;
    else unchecked.set(c, (unchecked.get(c) ?? 0) + 1);
  }
  const out: { country: string; projects: number }[] = [];
  for (const [country, projects] of [...unchecked].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    if (!total || inChecked / total >= GOLD_SHARE) break;
    out.push({ country, projects });
    inChecked += projects;
  }
  return out;
}

const joined = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** What the next level needs, in one sentence; undefined at Diamond. */
export function nextStep(kind: 'country' | 'tool', name: string, c: Coverage, records: CatalogueRecord[], now = new Date()): string | undefined {
  if (c.level === 'diamond') return undefined;
  const next = LEVEL_INFO[LEVELS[LEVELS.indexOf(c.level) + 1]].label;
  if (c.stale) return `${next} again, with a fresh search (the last one is over a year old)`;
  if (c.level === 'gold') return `${next}, a review by a named expert`;
  if (kind === 'country') {
    return c.level === 'bronze'
      ? `${next}, each grid operator, utility, regulator and ministry checked`
      : `${next}, all editions of national plans, development-bank reports and each planning body`;
  }
  if (c.level === 'bronze') return `${next}, a deep dive through the tool’s own channels`;
  const gap = countriesForToolGold(name, records, now).map((g) => g.country);
  if (!gap.length) return undefined;
  return `${next}, ${joined(gap.slice(0, 3))}${gap.length > 3 ? ` and ${gap.length - 3} more countries` : ''} checked organization by organization`;
}
