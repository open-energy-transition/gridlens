import { DETAILS_URL, INDEX_URL } from 'virtual:catalogue';
import type { CatalogueRecord } from '../types';
import { afterGrow } from './heroGate';

/**
 * The catalogue is fetched, not bundled: first the index (every field the charts read), later the long texts
 * (`DETAIL_FIELDS`, same list as the `catalogue-split` plugin in vite.config.ts). Until the details are in, a record
 * has empty values for them, so nothing breaks; they are then written into the same record objects.
 */
export const DETAIL_FIELDS = ['sources', 'notes', 'use_case', 'exact_snippet_or_quote', 'why_it_supports_the_claim', 'summary', 'source_link', 'official_website', 'dataset_origin', 'source_title', 'source_type', 'source_date', 'llm_search', 'llm_review'] as const;
type DetailField = (typeof DETAIL_FIELDS)[number];

/** Empty stand-ins for the detail fields of a record whose details are not loaded yet. */
export function withDetailDefaults<T extends Record<string, unknown>>(r: T): T & Pick<CatalogueRecord, DetailField> {
  const empty = Object.fromEntries(DETAIL_FIELDS.map((k) => [k, k === 'sources' || k.startsWith('llm_') ? [] : ''])) as unknown as Pick<CatalogueRecord, DetailField>;
  return Object.assign(empty, r);
}

/** Writes each details entry into the record at the same position; returns how many records got details. */
export function mergeDetails(records: CatalogueRecord[], details: Partial<CatalogueRecord>[]): number {
  const n = Math.min(records.length, details.length);
  for (let i = 0; i < n; i++) Object.assign(records[i], details[i]);
  return n;
}

let index: Promise<CatalogueRecord[]> | null = null;
let details: Promise<CatalogueRecord[]> | null = null;
let ready = false;

/** The catalogue index (fetched once). */
export function loadCatalogue(): Promise<CatalogueRecord[]> {
  // Parsed only once the hero field is not growing (`afterGrow`): the parse and the charts it wakes are one long task.
  index ??= fetch(INDEX_URL)
    .then((r) => { if (!r.ok) throw new Error(`catalogue: ${r.status}`); return r.text(); })
    .then(async (text) => { await afterGrow(); return JSON.parse(text) as Record<string, unknown>[]; })
    .then((rows) => rows.map((r) => withDetailDefaults(r) as unknown as CatalogueRecord));
  return index;
}

/**
 * Fetches and parses the details in a Worker, merging each chunk it posts into the records at its position, so the
 * 17 MB never block the main thread in one piece. Resolves once every chunk is in.
 */
function detailsInWorker(records: CatalogueRecord[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./detailsWorker.ts', import.meta.url), { type: 'module' });
    // Chunks are merged in order, each one after any hero build-up (heroGate), so merging never stalls the dots.
    let queue = Promise.resolve();
    w.onmessage = (e: MessageEvent<{ start?: number; rows?: Partial<CatalogueRecord>[]; done?: number; error?: string }>) => {
      const m = e.data;
      if (m.rows && m.start !== undefined) {
        const { start, rows } = m;
        queue = queue.then(afterGrow).then(() => { mergeDetails(records.slice(start, start + rows.length), rows); });
      } else if (m.done !== undefined || m.error) {
        w.terminate();
        if (m.error) reject(new Error(m.error));
        else queue.then(() => resolve());
      }
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message)); };
    w.postMessage(new URL(DETAILS_URL, window.location.href).href);
  });
}

/** The catalogue with its details merged in (fetched once; resolves to the same record objects). */
export function loadDetails(): Promise<CatalogueRecord[]> {
  details ??= typeof Worker !== 'undefined' && typeof window !== 'undefined'
    ? loadCatalogue().then((records) => detailsInWorker(records).then(() => { ready = true; performance.mark?.('gridlens:details'); return records; }))
    : Promise.all([loadCatalogue(), fetch(DETAILS_URL).then((r) => { if (!r.ok) throw new Error(`details: ${r.status}`); return r.json(); })])
      .then(([records, rows]) => { mergeDetails(records, rows as Partial<CatalogueRecord>[]); ready = true; return records; });
  details.catch(() => { details = null; });
  return details;
}

/** Whether the details are in. */
export const detailsReady = () => ready;
