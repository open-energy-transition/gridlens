import type { CatalogueRecord } from '../types';
import { usersOf } from './orgTypes';
import { isOpenSource } from './tools';
import { openGrowth } from './insights';
import { dateKey } from './dates';
import { projectImpact, type Impact } from './impact';

/** The headline figures under the intro (the hero's "GridLens tracks" panel). */
export interface HeroFacts {
  projects: number;
  organizations: number;
  countries: number;
  tools: number;
  openTools: number;
  /** Open-source projects in `year`, and how many times the count five years before (null when not a rise). */
  open: { count: number; times: number | null };
}

/** Dated projects from `from` on: what the hero stats and the hero dot field cover. */
export function recentProjects(catalogue: CatalogueRecord[], from: number): CatalogueRecord[] {
  return catalogue.filter((r) => r.year && r.year >= from);
}

/** The hero figures for the projects of the last ten years (`recent`); the growth line reads the whole catalogue. */
export function heroFacts(catalogue: CatalogueRecord[], recent: CatalogueRecord[], thisYear: number): HeroFacts {
  const orgs = new Set(recent.flatMap((r) => usersOf(r.organizations).map((o) => o.name)));
  return {
    projects: recent.length,
    countries: new Set(recent.flatMap((r) => r.countries)).size,
    organizations: orgs.size,
    tools: new Set(recent.map((r) => r.tool_name)).size,
    openTools: new Set(recent.filter((r) => isOpenSource(r.tool_name)).map((r) => r.tool_name)).size,
    open: openGrowth(catalogue, thisYear - 1),
  };
}

/**
 * Each tool's projects for the dot field, in the order the field reads them: tools in order of first appearance,
 * each tool's projects oldest first, unknown years last.
 */
export function fieldGroups<T extends Pick<CatalogueRecord, 'tool_name' | 'year' | 'date'>>(catalogue: T[]): Map<string, T[]> {
  const by = new Map<string, T[]>();
  for (const r of catalogue) {
    const list = by.get(r.tool_name);
    if (list) list.push(r); else by.set(r.tool_name, [r]);
  }
  for (const list of by.values()) list.sort((a, b) => Number(!a.year) - Number(!b.year) || dateKey(a.date, a.year).localeCompare(dateKey(b.date, b.year)));
  return by;
}

const IMPACT_CODE: Record<Impact, string> = { high: 'h', medium: 'm', low: 'l' };
const CODE_IMPACT: Record<string, Impact> = { h: 'high', m: 'medium', l: 'low' };

/**
 * A few KB computed at build time and inlined into the home page (`<script id="gl-summary">`), so the hero stats
 * and the dot field paint before the catalogue index (several MB) has arrived.
 */
export interface Summary {
  /** The year it was computed for: the overview's window moves with the year, so a stale summary is ignored. */
  year: number;
  facts: HeroFacts;
  /** Per tool, in field order: one impact letter (h/m/l) per project, in the field's project order. */
  field: [string, string][];
}

export function buildSummary(catalogue: CatalogueRecord[], thisYear: number, from: number): Summary {
  const recent = recentProjects(catalogue, from);
  return {
    year: thisYear,
    facts: heroFacts(catalogue, recent, thisYear),
    field: [...fieldGroups(recent)].map(([tool, list]) => [tool, list.map((r) => IMPACT_CODE[projectImpact(r)]).join('')]),
  };
}

/** Stand-in records for the dot field drawn from a summary: a tool, a year and an impact each (no texts, no links). */
export interface FieldStandIn { tool_name: string; year: number; date: string; impact: Impact }

export function summaryRecords(s: Summary): FieldStandIn[] {
  return s.field.flatMap(([tool, codes]) => [...codes].map((c) => ({ tool_name: tool, year: s.year, date: '', impact: CODE_IMPACT[c] ?? 'low' })));
}

let cached: Summary | null | undefined;

/** The summary inlined into the page, if it is there and for this year. */
export function readSummary(thisYear: number): Summary | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (typeof document === 'undefined') return null;
  try {
    const el = document.getElementById('gl-summary');
    const s = el?.textContent ? (JSON.parse(el.textContent) as Summary) : null;
    cached = s && s.year === thisYear && Array.isArray(s.field) ? s : null;
  } catch {
    cached = null;
  }
  return cached;
}
