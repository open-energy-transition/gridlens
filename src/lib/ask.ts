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
}

export interface AskAnswer {
  records: CatalogueRecord[];
  projects: number;
  organizations: number;
  countries: number;
  groups: { label: string; count: number }[];
  examples: CatalogueRecord[];
  sentence: string;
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

function groupByOf(q: string, hasTool: boolean): GroupBy | null {
  if (/\b(per|by|each) year|\btrend|over time|\bgrowth\b/i.test(q)) return 'year';
  if (/\b(which|what|most (used|popular|common)|top|compare|popular)\b.{0,25}\b(tools?|software|models?)\b/i.test(q)) return 'tool';
  if (/\b(which|what) countr|\bwhere\b|\bby country\b|\bcountries\b/i.test(q)) return 'country';
  if (/\b(what|which) (kinds?|types?) of (organi[sz]ations?|users?)|\bby (organi[sz]ation )?type\b/i.test(q)) return 'orgType';
  if (/\b(what|which) (decisions?|purposes?)|\bwhat for\b|\bused for\b|\bby (decision|purpose)\b/i.test(q)) return 'decision';
  if (/\b(who|which|what)\b/i.test(q)) return 'organization';
  if (/\bhow many\b/i.test(q)) return hasTool ? 'organization' : 'tool';
  return hasTool ? 'organization' : 'tool';
}

/** Keyword reading of a question; works without any AI. */
export function parseQuestion(question: string, countries: string[], thisYear = new Date().getFullYear()): AskQuery {
  const q = question.trim();
  const filters: Filters = { ...EMPTY_FILTERS };
  const tools = matches(q, TOOL_PATTERNS);
  if (tools.length) filters.toolName = tools.join('|');

  const byLength = [...countries].sort((a, b) => b.length - a.length);
  const named = byLength.filter((c) => new RegExp(`(?<![\\w])${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'i').test(q));
  const aliased = matches(q, COUNTRY_ALIASES).filter((c) => countries.includes(c));
  const picked = [...new Set([...named, ...aliased])].filter((c) => !named.some((n) => n !== c && n.includes(c)));
  const region = picked.length ? undefined : matches(q, REGION_WORDS)[0];
  if (picked.length) filters.country = picked.join('|');
  else if (region) filters.country = REGIONS[region].filter((c) => countries.includes(c)).join('|');

  const orgs = matches(q, ORG_WORDS);
  if (orgs.length) filters.orgType = orgs.join('|');
  const decisions = matches(q, DECISION_WORDS);
  if (decisions.length) filters.decision = decisions.join('|');
  if (/\bopen[- ]source\b/i.test(q)) filters.license = 'open_source';
  else if (/\b(commercial|proprietary)\b/i.test(q)) filters.license = 'proprietary';

  const since = q.match(/\b(?:since|from|after)\s+((?:19|20)\d{2})\b/i);
  const last = q.match(/\b(?:last|past)\s+(\d{1,2})\s+years?\b/i);
  if (since) filters.period = String(Math.max(1, thisYear - Number(since[1]) + (/after/i.test(since[0]) ? 0 : 1)));
  else if (last) filters.period = last[1];

  return { filters, groupBy: groupByOf(q, tools.length > 0), region };
}

const GROUP_OF_VALUE = new Map(ORG_GROUPS.map((g) => [g.id, g]));

/** The organizations that count as users of a record, narrowed to the asked-for organization types. */
function orgsOf(r: CatalogueRecord, filters: Filters) {
  const types = valuesOf(filters.orgType);
  return usersOf(r.organizations).filter((o) => !types.length || types.includes(orgGroup(o)));
}

function tally(records: CatalogueRecord[], key: (r: CatalogueRecord) => string[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of records) for (const k of new Set(key(r))) if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function runQuery(catalogue: CatalogueRecord[], query: AskQuery, thisYear = new Date().getFullYear()): AskAnswer {
  const { filters, groupBy } = query;
  const records = applyFilters(catalogue, filters, thisYear);
  const orgs = new Set(records.flatMap((r) => orgsOf(r, filters).map((o) => o.name)));
  const countries = new Set(records.flatMap((r) => (r.countries.length ? r.countries : [r.country_label])).filter(Boolean));
  const asked = valuesOf(filters.country);
  const key: Record<GroupBy, (r: CatalogueRecord) => string[]> = {
    tool: (r) => [r.tool_name],
    country: (r) => (r.countries.length ? r.countries : [r.country_label]).filter((c) => !asked.length || asked.includes(c)),
    organization: (r) => orgsOf(r, filters).map((o) => o.name),
    orgType: (r) => orgsOf(r, filters).map((o) => orgGroupLabel(orgGroup(o))),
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
  let s = `${p} by ${o} in ${c} match.`;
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
  if (f.toolName !== 'All') chips.push(valuesOf(f.toolName).join(' or '));
  if (query.region) chips.push(query.region);
  else if (f.country !== 'All') chips.push(valuesOf(f.country).join(' or '));
  if (f.orgType !== 'All') chips.push(valuesOf(f.orgType).map((g) => GROUP_OF_VALUE.get(g)?.label ?? g).join(' or '));
  if (f.decision !== 'All') chips.push(valuesOf(f.decision).join(' or '));
  if (f.license !== 'All') chips.push(f.license === 'open_source' ? 'Open-source tools' : 'Proprietary tools');
  if (f.period !== 'All') chips.push(`Since ${thisYear - Number(f.period) + 1}`);
  if (query.groupBy) chips.push(`By ${GROUP_NOUN[query.groupBy]}`);
  return chips;
}

/** A query proposed by an AI, checked against the vocabulary; unknown values are dropped, never trusted. */
export function queryFromJson(raw: unknown, countries: string[], thisYear = new Date().getFullYear()): AskQuery {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : []).map((x) => String(x).trim());
  const keep = (v: unknown, allowed: readonly string[]) => list(v).filter((x) => allowed.includes(x));
  const filters: Filters = { ...EMPTY_FILTERS };
  const tools = keep(o.tools, TOOLS.map((t) => t.name));
  if (tools.length) filters.toolName = tools.join('|');
  const region = keep(o.region, Object.keys(REGIONS))[0];
  const named = keep(o.countries, countries);
  if (named.length) filters.country = named.join('|');
  else if (region) filters.country = REGIONS[region].filter((c) => countries.includes(c)).join('|');
  const orgTypes = keep(o.organization_types, ORG_GROUPS.map((g) => g.id));
  if (orgTypes.length) filters.orgType = orgTypes.join('|');
  const decisions = keep(o.decisions, DECISION_TYPES);
  if (decisions.length) filters.decision = decisions.join('|');
  const license = keep(o.license, ['open_source', 'proprietary'])[0];
  if (license) filters.license = license;
  const since = Number(o.since_year);
  if (Number.isInteger(since) && since >= 1990 && since <= thisYear) filters.period = String(thisYear - since + 1);
  const groupBy = keep(o.group_by, GROUP_BY)[0] as GroupBy | undefined;
  return { filters, groupBy: groupBy ?? null, region: named.length ? undefined : region };
}
