import type { CatalogueRecord, Filters } from '../types';
import { EMPTY_FILTERS } from '../types';
import { applyFilters } from './filters';
import { DECISION_TYPES, decisionOf } from './insights';
import { ORG_GROUPS, orgGroup, orgGroupLabel, usersOf } from './orgTypes';
import { EU_MEMBERS, EUROPE } from './regions';
import { rankProjects } from './impact';
import { TOOLS } from './tools';
import { valuesOf } from './multi';

/**
 * The Ask page's query engine. A question becomes a filter set plus an optional "group by"; the answer is
 * computed from the catalogue in the browser. Nothing is sent anywhere. An AI, when the reader connects one,
 * only proposes the same query (see askAi.ts); facts always come from here.
 */

export const GROUP_BY = ['tool', 'country', 'organization', 'orgType', 'decision', 'year'] as const;
export type GroupBy = (typeof GROUP_BY)[number];

export interface AskQuery {
  filters: Filters;
  groupBy: GroupBy | null;
  /** Region word the reader used ("Africa"), shown instead of the country list it stands for. */
  region?: string;
  /** Region or countries the reader left out ("outside Europe"), shown as a chip. */
  excluded?: string;
  /** Organizations the question names (catalogue spellings). */
  organizations?: string[];
  /** Year bounds; the start also sets filters.period so the Projects link keeps it. */
  yearFrom?: number;
  yearTo?: number;
  /** "PLEXOS vs PyPSA": the values to put side by side, one column each. */
  compare?: { by: 'tool' | 'country' | 'organization'; values: string[] };
}

/** Organization names and the words that refer to them in a question. */
export type OrgIndex = { name: string; keys: RegExp[] }[];

export interface AskAnswer {
  records: CatalogueRecord[];
  projects: number;
  organizations: number;
  countries: number;
  groups: { label: string; count: number }[];
  examples: CatalogueRecord[];
  sentence: string;
  /** False when the question named nothing the catalogue knows: no tool, place, organization, topic or year. */
  understood: boolean;
}

/** Countries of each region, in the dataset's spellings. */
export const REGIONS: Record<string, string[]> = {
  Africa: ['Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cabo Verde', 'Cameroon', 'Chad', 'Comoros',
    "Cote d'Ivoire", 'Democratic Republic of Congo', 'Djibouti', 'Egypt', 'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia',
    'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Malawi', 'Mali', 'Mauritania',
    'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Republic of the Congo', 'Rwanda', 'Sao Tome and Principe',
    'Senegal', 'Sierra Leone', 'South Africa', 'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'],
  Europe: [...EUROPE, 'Andorra', 'Belarus', 'Liechtenstein', 'Monaco', 'San Marino', 'Sweden', 'Northern Ireland', 'Russia'],
  'European Union': [...EU_MEMBERS, 'Sweden'],
  'Latin America & Caribbean': ['Antigua and Barbuda', 'Argentina', 'Aruba', 'Bahamas', 'Barbados', 'Belize', 'Bolivia', 'Brazil',
    'Chile', 'Colombia', 'Costa Rica', 'Cuba', 'Dominica', 'Dominican Republic', 'Ecuador', 'El Salvador', 'Grenada', 'Guatemala',
    'Guyana', 'Haiti', 'Honduras', 'Jamaica', 'Mexico', 'Nicaragua', 'Panama', 'Paraguay', 'Peru', 'Puerto Rico',
    'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines', 'Suriname', 'Trinidad and Tobago', 'Uruguay', 'Venezuela'],
  'North America': ['United States', 'Canada', 'Mexico'],
  'Middle East': ['Bahrain', 'Iran', 'Iraq', 'Israel', 'Jordan', 'Kuwait', 'Lebanon', 'Oman', 'Palestine', 'Qatar', 'Saudi Arabia',
    'United Arab Emirates', 'Yemen'],
  Asia: ['Afghanistan', 'Bangladesh', 'Bhutan', 'Brunei', 'Cambodia', 'China', 'Hong Kong', 'India', 'Indonesia', 'Japan', 'Kazakhstan',
    'Kyrgyzstan', 'Lao PDR', 'Laos', 'Malaysia', 'Maldives', 'Mongolia', 'Myanmar', 'Nepal', 'North Korea', 'Pakistan', 'Philippines',
    'Singapore', 'South Korea', 'Sri Lanka', 'Taiwan', 'Tajikistan', 'Thailand', 'Timor-Leste', 'Turkmenistan', 'Uzbekistan', 'Vietnam',
    'Central Asia', 'Southeast Asia', 'ASEAN'],
  'Southeast Asia': ['Brunei', 'Cambodia', 'Indonesia', 'Lao PDR', 'Laos', 'Malaysia', 'Myanmar', 'Philippines', 'Singapore', 'Thailand',
    'Timor-Leste', 'Vietnam', 'Southeast Asia', 'ASEAN'],
  Oceania: ['Australia', 'Fiji', 'Kiribati', 'Micronesia', 'Micronesia, Federated States of', 'Nauru', 'New Zealand', 'Palau',
    'Papua New Guinea', 'Samoa', 'Solomon Islands', 'Tonga', 'Vanuatu'],
};

const REGION_WORDS: [RegExp, string][] = [
  [/\b(european union|\beu\b)/i, 'European Union'],
  [/\b(latin americ|south americ|central americ|caribbean|latam\b)/i, 'Latin America & Caribbean'],
  [/\bsouth[- ]?east asia|\basean\b/i, 'Southeast Asia'],
  [/\bmiddle east|\bmena\b|\bgulf states\b/i, 'Middle East'],
  [/\bnorth americ/i, 'North America'],
  [/\b(oceania|pacific islands?)\b/i, 'Oceania'],
  [/\bafrica/i, 'Africa'],
  [/\beurope/i, 'Europe'],
  [/\basia/i, 'Asia'],
];

const COUNTRY_ALIASES: [RegExp, string][] = [
  [/\b(usa|u\.s\.a?\.?|united states of america)(?![\w])/i, 'United States'],
  [/\bUS\b/, 'United States'],
  [/\b(uk|u\.k\.|britain|great britain|england|scotland)\b/i, 'United Kingdom'],
  [/\b(korea|republic of korea)\b/i, 'South Korea'],
  [/\b(türkiye|turkiye)\b/i, 'Turkey'],
  [/\b(ivory coast|côte d'ivoire)\b/i, "Cote d'Ivoire"],
  [/\b(drc|dr congo)\b/i, 'Democratic Republic of Congo'],
  [/\b(uae|emirates)\b/i, 'United Arab Emirates'],
  [/\bczechia\b/i, 'Czech Republic'],
];

/** Tool names in questions; LEAP and TIMES are ordinary words, so only their upper-case spelling counts. */
const TOOL_PATTERNS: [RegExp, string][] = TOOLS.map((t) => {
  const extra: Record<string, string> = { 'PSS/E': '|pss\\s?e|psse', PowerFactory: '|digsilent', PyPSA: '|pypsa-\\w+' };
  const esc = t.name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const caseSensitive = ['LEAP', 'TIMES'].includes(t.name);
  return [new RegExp(`(?<![\\w-])(${esc}${extra[t.name] ?? ''})(?![\\w])`, caseSensitive ? '' : 'i'), t.name];
});

const ORG_WORDS: [RegExp, string][] = [
  [/\bregulat/i, 'regulator'],
  [/\b(tsos?|dsos?|isos?|rtos?|grid operators?|system operators?|transmission (system )?operators?|distribution (system )?operators?)\b/i, 'grid_operator'],
  [/\b(utilit(y|ies)|energy compan(y|ies)|power compan(y|ies)|generators?|developers?)\b/i, 'utility'],
  [/\b(ministr(y|ies)|governments?|agenc(y|ies)|public authorit)/i, 'government'],
  [/\b(universit(y|ies)|academi|research|think[- ]tanks?|labs?\b|laborator)/i, 'research'],
  [/\b(consult|vendors?)/i, 'consultancy'],
  [/\b(development banks?|world bank|international|ngos?|donors?|multilateral)/i, 'international'],
];

const DECISION_WORDS: [RegExp, string][] = [
  [/\b(net[- ]zero|decarboni|pathways?|climate|long[- ]term|energy transition|scenario)/i, 'Long-term Pathways & Climate Targets'],
  [/\b(capacity expansion|investment|generation planning|storage|batter|integrated resource plan|\birp\b)/i, 'Generation & Storage Investment'],
  [/\b(transmission planning|distribution planning|grid planning|network planning|grid expansion|hosting capacity|tyndp|interconnector)/i,
    'Transmission & Distribution Planning'],
  [/\b(adequacy|security of supply|reliability|loss of load|lolp|lole)/i, 'Resource Adequacy & Security of Supply'],
  [/\b(operation|dispatch|flexibility|unit commitment|balancing|redispatch)/i, 'System Operation & Flexibility'],
  [/\b(market|price|tariff design|bidding)/i, 'Markets & Prices'],
  [/\b(grid connection|connection stud|stability|dynamic|short[- ]circuit|protection|harmonic|transient|emt\b)/i, 'Grid Connection & Stability'],
  [/\b(policy|regulation|regulatory|subsid)/i, 'Policy & Regulation'],
];

/** Matching words in the question, without overlapping matches counted twice. */
function matches(text: string, patterns: [RegExp, string][]): string[] {
  const found: string[] = [];
  for (const [re, value] of patterns) if (re.test(text) && !found.includes(value)) found.push(value);
  return found;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const STOP = new Set(['energy', 'power', 'grid', 'climate', 'research', 'government', 'national', 'electricity', 'ministry', 'university',
  'institute', 'agency', 'commission', 'council', 'group', 'company', 'system', 'systems', 'transition', 'future', 'network', 'global',
  'general', 'american', 'european', 'international', 'united', 'federal', 'state', 'public', 'central', 'southern', 'northern', 'eastern',
  'western', 'new', 'royal', 'imperial', 'technical', 'open', 'smart', 'green', 'clean', 'renewable', 'sustainable', 'electric', 'electrical',
  'department', 'office', 'school', 'center', 'centre', 'laboratory', 'association', 'foundation', 'bank', 'world', 'asian', 'african',
  'danish', 'german', 'french', 'swiss', 'british', 'indian', 'chinese', 'japanese', 'korean', 'nordic', 'pacific', 'atlantic', 'regional',
  'independent', 'transmission', 'distribution', 'generation', 'utility', 'market', 'markets', 'water', 'wind', 'solar', 'hydro', 'nuclear']);
const NOT_ACRONYMS = new Set(['US', 'UK', 'EU', 'UN', 'IT', 'AI', 'OR', 'AND', 'THE', 'CEO', 'GW', 'MW', 'PV', 'TSO', 'DSO', 'ISO', 'RTO', 'IRP', 'NDC', 'EMT',
  ...TOOLS.map((t) => t.name.toUpperCase())]);
const LEGAL = /[\s,]+(holdings?|soc|ltd\.?|limited|inc\.?|llc|gmbh|s\.?\s?a\.?|s\.p\.a\.?|plc|ag|a\/?s|asa|oy|ab|b\.?v\.?|n\.?v\.?|co\.?|corp\.?|corporation|pty|sa de cv)\b\.?/gi;

/** Names and short forms of the organizations in the catalogue: "Eskom Holdings SOC Ltd" → Eskom, "… (AEMO)" → AEMO. */
export function buildOrgIndex(catalogue: CatalogueRecord[]): OrgIndex {
  const names = [...new Set(catalogue.flatMap((r) => usersOf(r.organizations).map((o) => o.name)))];
  const countries = new Set(catalogue.flatMap((r) => r.countries).map((c) => c.toLowerCase()));
  const firstWords = new Map<string, number>();
  for (const n of names) { const w = n.split(/\s+/)[0]; firstWords.set(w, (firstWords.get(w) ?? 0) + 1); }
  const index: OrgIndex = [];
  for (const name of names) {
    const keys: RegExp[] = [];
    const base = name.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    const short = base.replace(LEGAL, '').trim();
    for (const form of new Set([base, short])) {
      const acronym = /^[A-Z][A-Z0-9&-]{1,11}$/.test(form) && !NOT_ACRONYMS.has(form);
      if (form.includes(' ') ? form.length >= 8 : acronym || (form.length >= 4 && !STOP.has(form.toLowerCase()) && !countries.has(form.toLowerCase())))
        keys.push(new RegExp(`(?<![\\w])${esc(form)}(?![\\w])`, form === form.toUpperCase() ? '' : 'i'));
    }
    // A distinctive first word ("Terna" in "Terna Rete Italia") counts when written with its capital, and no other organization shares it.
    const first = base.split(/\s+/)[0];
    if (first !== short && /^[A-Z][a-zà-ÿ]{3,}$/.test(first) && firstWords.get(first) === 1 && !STOP.has(first.toLowerCase())
      && !countries.has(first.toLowerCase()) && !REGION_WORDS.some(([re]) => re.test(first))
      && !TOOLS.some((t) => t.name.toLowerCase() === first.toLowerCase()))
      keys.push(new RegExp(`(?<![\\w])${esc(first)}(?![\\w])`));
    for (const m of name.matchAll(/\(([^)]+)\)/g)) {
      for (const part of m[1].split(/[,/;]\s*/)) {
        const a = part.trim();
        if (/^[A-Z][A-Za-z0-9&-]{1,11}$/.test(a) && /[A-Z].*[A-Z]/.test(a) && !NOT_ACRONYMS.has(a.toUpperCase()))
          keys.push(new RegExp(`(?<![\\w-])${esc(a)}(?![\\w-])`));
      }
    }
    if (keys.length) index.push({ name, keys });
  }
  return index;
}

/** Organizations a text names; when one match's name contains another's ("Eskom" in "Eskom Holdings"), both count. */
export function findOrgs(text: string, index: OrgIndex): string[] {
  const hits: { name: string; len: number }[] = [];
  for (const o of index) {
    const m = o.keys.map((k) => text.match(k)?.[0]).find(Boolean);
    if (m) hits.push({ name: o.name, len: m.length });
  }
  // Short forms shared by many organizations are too vague to filter by.
  return hits.length > 8 ? hits.filter((h) => h.len >= 8).map((h) => h.name).slice(0, 8) : hits.map((h) => h.name);
}

/** What to list for a question: "which tools" → tools, "who" → organizations, an organization's own question → its tools. */
export function groupByOf(q: string, hasTool: boolean, hasOrg: boolean): GroupBy | null {
  if (/\b(per|by|each) year|\btrend|over time|\bgrowth\b/i.test(q)) return 'year';
  if (/\b(which|what|most (used|popular|common)|top|compare|popular)\b.{0,25}\b(tools?|software|models?)\b/i.test(q)) return 'tool';
  if (/\b(which|what) countr|\bwhere\b|\bby country\b|\bcountries\b/i.test(q)) return 'country';
  if (/\b(what|which) (kinds?|types?) of (organi[sz]ations?|users?)|\bby (organi[sz]ation )?type\b/i.test(q)) return 'orgType';
  if (/\b(what|which) (decisions?|purposes?)|\bwhat for\b|\bused for\b|\bby (decision|purpose)\b/i.test(q)) return 'decision';
  if (hasOrg) return hasTool ? 'decision' : 'tool';
  if (/\b(who|which|what)\b/i.test(q)) return 'organization';
  return hasTool ? 'organization' : 'tool';
}

const EXCLUDE = /\b(?:outside(?: of)?|except(?: for)?|excluding|apart from|other than|not in|beyond)\s+(?:the\s+)?([^?.!,;]{2,60})/i;

/** Countries named in a text, in the dataset's spellings. */
function countriesIn(text: string, countries: string[]): string[] {
  const named = [...countries].sort((a, b) => b.length - a.length)
    .filter((c) => new RegExp(`(?<![\\w])${esc(c)}(?![\\w])`, 'i').test(text));
  const aliased = matches(text, COUNTRY_ALIASES).filter((c) => countries.includes(c));
  return [...new Set([...named, ...aliased])].filter((c) => !named.some((n) => n !== c && n.includes(c)));
}

function placesIn(text: string, countries: string[]): { list: string[]; region?: string } {
  const named = countriesIn(text, countries);
  if (named.length) return { list: named };
  const region = matches(text, REGION_WORDS)[0];
  return region ? { list: REGIONS[region].filter((c) => countries.includes(c)), region } : { list: [] };
}

function yearsIn(q: string, thisYear: number): { from?: number; to?: number } {
  const y = '((?:19|20)\\d{2})';
  const range = q.match(new RegExp(`\\b(?:between\\s+)?${y}\\s*(?:-|–|—|to|until|and)\\s*${y}\\b`, 'i'));
  if (range) return { from: Math.min(+range[1], +range[2]), to: Math.max(+range[1], +range[2]) };
  const since = q.match(new RegExp(`\\b(since|from|after)\\s+${y}\\b`, 'i'));
  if (since) return { from: +since[2] + (/after/i.test(since[1]) ? 1 : 0) };
  const before = q.match(new RegExp(`\\b(?:before|until|up to)\\s+${y}\\b`, 'i'));
  if (before) return { to: +before[1] - (/before/i.test(before[0]) ? 1 : 0) };
  const inYear = q.match(new RegExp(`\\b(?:in|during|for)\\s+${y}\\b`, 'i'));
  if (inYear) return { from: +inYear[1], to: +inYear[1] };
  const last = q.match(/\b(?:last|past)\s+(\d{1,2})\s+years?\b/i);
  if (last) return { from: thisYear - Number(last[1]) + 1 };
  return {};
}

/** Keyword reading of a question; works without any AI. */
export function parseQuestion(question: string, countries: string[], thisYear = new Date().getFullYear(), orgs: OrgIndex = []): AskQuery {
  const full = question.trim();
  const ex = full.match(EXCLUDE);
  const q = ex ? full.replace(ex[0], ' ') : full;
  const filters: Filters = { ...EMPTY_FILTERS };
  const tools = matches(q, TOOL_PATTERNS);
  if (tools.length) filters.toolName = tools.join('|');

  const organizations = findOrgs(q, orgs);
  const place = placesIn(q, countries);
  const out = ex ? placesIn(ex[1], countries) : { list: [] as string[] };
  const left = new Set(out.list);
  if (left.size) filters.country = (place.list.length ? place.list : countries).filter((c) => !left.has(c)).join('|');
  else if (place.list.length && !(organizations.length && !place.region && place.list.every((c) => organizations.some((o) => o.includes(c)))))
    filters.country = place.list.join('|');

  const types = matches(q, ORG_WORDS);
  if (types.length && !organizations.length) filters.orgType = types.join('|');
  const decisions = matches(q, DECISION_WORDS);
  if (decisions.length) filters.decision = decisions.join('|');
  if (/\bopen[- ]source\b/i.test(q)) filters.license = 'open_source';
  else if (/\b(commercial|proprietary)\b/i.test(q)) filters.license = 'proprietary';

  const { from, to } = yearsIn(q, thisYear);
  const comparing = /\b(vs\.?|versus|compare[ds]?|comparison|difference between|differ)\b/i.test(q);
  const compare = !comparing ? undefined
    : tools.length >= 2 ? { by: 'tool' as const, values: tools }
    : organizations.length >= 2 ? { by: 'organization' as const, values: organizations }
    : !place.region && place.list.length >= 2 && !left.size ? { by: 'country' as const, values: place.list }
    : undefined;
  if (from) filters.period = String(Math.max(1, thisYear - from + 1));
  return {
    filters, groupBy: groupByOf(q, tools.length > 0, organizations.length > 0),
    region: filters.country !== 'All' ? place.region : undefined,
    excluded: left.size ? out.region ?? placeLabel(out.list) : undefined,
    organizations: organizations.length ? organizations : undefined, yearFrom: from, yearTo: to, compare,
  };
}

export interface CompareColumn {
  label: string;
  answer: AskAnswer;
  orgs: { label: string; count: number }[];
  decisions: { label: string; count: number }[];
  countries: { label: string; count: number }[];
}

/** One column per compared value, each the same question narrowed to that value. */
export function runCompare(catalogue: CatalogueRecord[], query: AskQuery, thisYear = new Date().getFullYear()): CompareColumn[] {
  if (!query.compare) return [];
  return query.compare.values.map((v) => {
    const by = query.compare!.by;
    const q: AskQuery = {
      ...query, compare: undefined, groupBy: null,
      filters: { ...query.filters, ...(by === 'tool' ? { toolName: v } : by === 'country' ? { country: v } : {}) },
      organizations: by === 'organization' ? [v] : query.organizations,
    };
    const answer = runQuery(catalogue, q, thisYear);
    const top = (g: GroupBy) => runQuery(catalogue, { ...q, groupBy: g }, thisYear).groups.slice(0, 5);
    const oneCountry = by === 'country' || valuesOf(query.filters.country).length === 1;
    return { label: v, answer, orgs: top('organization'), decisions: top('decision').filter((d) => d.label !== 'Not specified'),
      countries: oneCountry ? [] : top('country') };
  });
}

/** A short name for a list of countries: the region they make up, or "45 countries". */
export function placeLabel(list: string[]): string {
  const set = new Set(list);
  const region = Object.entries(REGIONS).find(([, cs]) => cs.filter((c) => set.has(c)).length >= Math.max(3, 0.8 * cs.length));
  if (region && list.every((c) => REGIONS[region[0]].includes(c))) return region[0];
  return list.length > 4 ? `${list.length} countries` : list.join(', ');
}

/** Whether the query narrows the catalogue at all; a bare "group by" does not count. */
export function understood(query: AskQuery): boolean {
  const f = query.filters;
  return (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).some((k) => f[k] !== EMPTY_FILTERS[k])
    || !!query.organizations?.length || query.yearTo !== undefined;
}

const GROUP_OF_VALUE = new Map(ORG_GROUPS.map((g) => [g.id, g]));

/** The organizations that count as users of a record, narrowed to the asked-for organizations or types. */
function orgsOf(r: CatalogueRecord, query: AskQuery) {
  const types = valuesOf(query.filters.orgType);
  const named = query.organizations;
  return usersOf(r.organizations).filter((o) => (!types.length || types.includes(orgGroup(o))) && (!named?.length || named.includes(o.name)));
}

function tally(records: CatalogueRecord[], key: (r: CatalogueRecord) => string[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of records) for (const k of new Set(key(r))) if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function runQuery(catalogue: CatalogueRecord[], query: AskQuery, thisYear = new Date().getFullYear()): AskAnswer {
  const { filters, groupBy } = query;
  const records = applyFilters(catalogue, filters, thisYear)
    .filter((r) => !query.organizations?.length || orgsOf(r, query).length > 0)
    .filter((r) => query.yearTo === undefined || (!!r.year && r.year <= query.yearTo));
  const orgs = new Set(records.flatMap((r) => orgsOf(r, query).map((o) => o.name)));
  const countries = new Set(records.flatMap((r) => (r.countries.length ? r.countries : [r.country_label])).filter(Boolean));
  const asked = valuesOf(filters.country);
  const key: Record<GroupBy, (r: CatalogueRecord) => string[]> = {
    tool: (r) => [r.tool_name],
    country: (r) => (r.countries.length ? r.countries : [r.country_label]).filter((c) => !asked.length || asked.includes(c)),
    organization: (r) => orgsOf(r, query).map((o) => o.name),
    orgType: (r) => orgsOf(r, query).map((o) => orgGroupLabel(orgGroup(o))),
    decision: (r) => [decisionOf(r)],
    year: (r) => (r.year ? [String(r.year)] : []),
  };
  let groups = groupBy ? tally(records, key[groupBy]) : [];
  if (groupBy === 'year') groups = groups.sort((a, b) => a.label.localeCompare(b.label));
  const single = valuesOf(filters.country).length === 1 ? filters.country : undefined;
  return {
    records,
    projects: records.length,
    organizations: orgs.size,
    countries: countries.size,
    groups,
    examples: rankProjects(records, single).slice(0, 8),
    sentence: sentenceFor(query, records.length, orgs.size, countries.size, groups),
    understood: understood(query),
  };
}

const GROUP_NOUN: Record<GroupBy, string> = {
  tool: 'tool', country: 'country', organization: 'organization', orgType: 'organization type', decision: 'decision', year: 'year',
};

function sentenceFor(query: AskQuery, projects: number, orgs: number, countries: number, groups: { label: string; count: number }[]): string {
  if (!projects) return 'No projects in the catalogue match this question. Try fewer conditions.';
  const p = `${projects.toLocaleString('en')} project${projects === 1 ? '' : 's'}`;
  const o = `${orgs.toLocaleString('en')} organization${orgs === 1 ? '' : 's'}`;
  const c = `${countries} countr${countries === 1 ? 'y' : 'ies'}`;
  let s = query.organizations?.length === 1 ? `${query.organizations[0]}: ${p} in ${c}.` : `${p} by ${o} in ${c} match.`;
  const g = query.groupBy;
  if (g && g !== 'year' && groups.length) {
    const top = groups.slice(0, 3).map((x) => `${x.label} (${x.count})`).join(', ');
    s += ` Most projects by ${GROUP_NOUN[g]}: ${top}.`;
  }
  return s;
}

/** Readable chips for the filters a query applied: what the reader can check and change. */
export function describe(query: AskQuery, thisYear = new Date().getFullYear()): string[] {
  const f = query.filters;
  const chips: string[] = [];
  if (query.organizations?.length) chips.push(query.organizations.join(' or '));
  if (f.toolName !== 'All') chips.push(valuesOf(f.toolName).join(' or '));
  if (query.excluded) chips.push(query.region ? `${query.region} except ${query.excluded}` : `Outside ${query.excluded}`);
  else if (query.region) chips.push(query.region);
  else if (f.country !== 'All' && !(query.organizations?.length && valuesOf(f.country).length > 20)) chips.push(valuesOf(f.country).join(' or '));
  if (f.orgType !== 'All') chips.push(valuesOf(f.orgType).map((g) => GROUP_OF_VALUE.get(g)?.label ?? g).join(' or '));
  if (f.decision !== 'All') chips.push(valuesOf(f.decision).join(' or '));
  if (f.license !== 'All') chips.push(f.license === 'open_source' ? 'Open-source tools' : 'Proprietary tools');
  const from = query.yearFrom ?? (f.period !== 'All' ? thisYear - Number(f.period) + 1 : undefined);
  const to = query.yearTo;
  if (from && to) chips.push(from === to ? `In ${from}` : `${from}–${to}`);
  else if (from) chips.push(`Since ${from}`);
  else if (to) chips.push(`Up to ${to}`);
  else chips.push('All years');
  if (query.compare) chips.push(`Compare ${query.compare.values.join(' · ')}`);
  else if (query.groupBy) chips.push(`By ${GROUP_NOUN[query.groupBy]}`);
  return chips;
}

/** A query proposed by an AI, checked against the vocabulary; unknown values are dropped, never trusted. */
export function queryFromJson(raw: unknown, countries: string[], thisYear = new Date().getFullYear(), orgs: OrgIndex = []): AskQuery {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : []).map((x) => String(x).trim());
  const keep = (v: unknown, allowed: readonly string[]) => list(v).filter((x) => allowed.includes(x));
  const year = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) >= 1990 && Number(v) <= thisYear ? Number(v) : undefined);
  const filters: Filters = { ...EMPTY_FILTERS };
  const tools = keep(o.tools, TOOLS.map((t) => t.name));
  if (tools.length) filters.toolName = tools.join('|');
  const region = keep(o.region, Object.keys(REGIONS))[0];
  const named = keep(o.countries, countries);
  const inside = named.length ? named : region ? REGIONS[region].filter((c) => countries.includes(c)) : [];
  const exRegion = keep(o.exclude_region, Object.keys(REGIONS))[0];
  const left = new Set([...keep(o.exclude_countries, countries), ...(exRegion ? REGIONS[exRegion] : [])]);
  if (left.size) filters.country = (inside.length ? inside : countries).filter((c) => !left.has(c)).join('|');
  else if (inside.length) filters.country = inside.join('|');
  const organizations = [...new Set(list(o.organizations).flatMap((t) => findOrgs(t, orgs)))].slice(0, 8);
  const orgTypes = keep(o.organization_types, ORG_GROUPS.map((g) => g.id));
  if (orgTypes.length && !organizations.length) filters.orgType = orgTypes.join('|');
  const decisions = keep(o.decisions, DECISION_TYPES);
  if (decisions.length) filters.decision = decisions.join('|');
  const license = keep(o.license, ['open_source', 'proprietary'])[0];
  if (license) filters.license = license;
  const yearFrom = year(o.year_from ?? o.since_year);
  const yearTo = year(o.year_to);
  if (yearFrom) filters.period = String(thisYear - yearFrom + 1);
  const groupBy = keep(o.group_by, GROUP_BY)[0] as GroupBy | undefined;
  const cmp = keep(o.compare_by, ['tool', 'country', 'organization'])[0] as 'tool' | 'country' | 'organization' | undefined;
  const cmpValues = cmp === 'tool' ? tools : cmp === 'country' ? named : cmp === 'organization' ? organizations : [];
  return {
    compare: cmp && cmpValues.length >= 2 ? { by: cmp, values: cmpValues } : undefined,
    filters, groupBy: groupBy ?? null, region: !named.length ? region : undefined,
    excluded: left.size ? exRegion ?? placeLabel([...left]) : undefined,
    organizations: organizations.length ? organizations : undefined, yearFrom, yearTo,
  };
}
