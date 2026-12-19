import type { CatalogueRecord } from '../types';
import { usersOf } from './orgTypes';

export const QUOTE_MIN = 80;
export const QUOTE_MAX = 300;
/** Quotes from the last five calendar years come first. */
export const RECENT_YEARS = 5;

/** How a quote has to spell its tool; any other tool: its name, in any case. */
const NAMED: Record<string, RegExp> = {
  LEAP: /\bLEAP\b/,
  TIMES: /\bTIMES\b/,
  SDDP: /\bSDDP\b/,
  'PSS/E': /pss.?e\b/i,
  PowerFactory: /power ?factory/i,
  Bid3: /bid ?3/i,
  pandapower: /panda ?power/i,
};

/** Titles that are a link, a file name or a stand-in rather than the project's name. */
const JUNK_TITLE = /^(https?:\/\/|www\.)|\.(pdf|docx?|pptx?|xlsx?)\b|^Microsoft (Word|PowerPoint)|^Untitled|^\S+\.\S+\/\S+|^(Home|News|Noticias|Slide \d+|PowerPoint Presentation|Presentation|Document|(Final |Annual )?Report)$/i;
const OTHER_SCRIPT = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;
const CUT = /\.\.\.|…/;
const STARTS_A_SENTENCE = /^[\p{Lu}\d]/u;
const ENDS_A_SENTENCE = /[.!?]["”’')\]]?$/;
/** Leftovers of the page it was copied from (markdown, links), or a reference list entry ending in an initial ("Smith, A."). */
const NOT_PROSE = /\*\*|__|https?:\/\/|www\.|\s\p{Lu}\.$/u;

export function namesTool(tool: string, text: string): boolean {
  return (NAMED[tool] ?? new RegExp(tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).test(text);
}

/** The project's verbatim quote: that of its first source. */
export function quoteOf(r: CatalogueRecord): string {
  return (r.sources[0]?.quote || r.exact_snippet_or_quote || '').trim();
}

/**
 * Whether a project's quote can stand on its own: 80 to 300 characters, names the tool, a whole sentence (starts
 * with a capital or a number, ends with a full stop) that is not stitched together from pieces, in Latin script;
 * the project has a year, a real title, a source link and at least one organization that used the tool.
 */
export function isQuotable(r: CatalogueRecord): boolean {
  const q = quoteOf(r);
  const title = (r.project_title ?? '').trim();
  return q.length >= QUOTE_MIN && q.length <= QUOTE_MAX
    && Boolean(r.year)
    && namesTool(r.tool_name, q)
    && STARTS_A_SENTENCE.test(q) && ENDS_A_SENTENCE.test(q) && !CUT.test(q) && !NOT_PROSE.test(q) && !OTHER_SCRIPT.test(q)
    && title !== '' && !JUNK_TITLE.test(title)
    && /^https?:\/\//.test(r.sources[0]?.link ?? '')
    && usersOf(r.organizations).length > 0;
}

/** Small seeded generator (mulberry32): the same seed gives the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Common English words: a quote with two of them reads as English. */
const ENGLISH = new Set(['the', 'and', 'of', 'with', 'used', 'using', 'for', 'was', 'to', 'is']);

/** Whether a quote is in English, the language of the site; such quotes are shown first. */
export function isEnglish(text: string): boolean {
  return text.toLowerCase().split(/[^a-z]+/).filter((w) => ENGLISH.has(w)).length >= 2;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The quotable projects in the order they are shown, fixed by the seed. Tools take turns (in a shuffled order),
 * so the first quote is as likely from a small tool as from a large one and the next comes from another tool;
 * within a tool the last five years come before older ones, and in each of the two English quotes before those
 * in other languages, each group shuffled.
 */
export function quoteOrder(records: CatalogueRecord[], seed: number, thisYear = new Date().getFullYear()): CatalogueRecord[] {
  const random = seeded(seed);
  const byTool = new Map<string, CatalogueRecord[]>();
  // Sorted first, so the order depends on the seed and not on the order of the data.
  for (const r of records.filter(isQuotable).sort((a, b) => a.project_id.localeCompare(b.project_id))) {
    byTool.set(r.tool_name, [...(byTool.get(r.tool_name) ?? []), r]);
  }
  const group = (r: CatalogueRecord) => (r.year! > thisYear - RECENT_YEARS ? 0 : 2) + (isEnglish(quoteOf(r)) ? 0 : 1);
  const queues = shuffled([...byTool.keys()].sort(), random).map((tool) => {
    const own = byTool.get(tool)!;
    return [0, 1, 2, 3].flatMap((g) => shuffled(own.filter((r) => group(r) === g), random));
  });
  const order: CatalogueRecord[] = [];
  for (let turn = 0; queues.some((q) => turn < q.length); turn += 1) {
    for (const q of queues) if (turn < q.length) order.push(q[turn]);
  }
  return order;
}

/** The quote to show: the one named in the link when it is in the order, otherwise the first; and the one after it. */
export function pickQuote(order: CatalogueRecord[], id = ''): { current: CatalogueRecord; next: CatalogueRecord; index: number } | null {
  if (!order.length) return null;
  const index = Math.max(0, order.findIndex((r) => r.project_id === id));
  return { current: order[index], next: order[(index + 1) % order.length], index };
}
