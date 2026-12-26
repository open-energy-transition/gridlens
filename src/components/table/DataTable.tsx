import { useMemo } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ExternalLink } from 'lucide-react';
import { slug } from '../../lib/router';
import Link from '../common/Link';
import ToolLogo from '../common/ToolLogo';
import { projectDate } from '../../lib/dates';
import type { CatalogueRecord } from '../../types';
import { safe } from '../../lib/filters';
import EmptyState from '../common/EmptyState';
import { correctionUrl } from '../../lib/links';
import { SCOPE_LABELS } from '../../lib/regions';
import { DECISION_INFO, decisionOf } from '../../lib/insights';
import { IMPACT_INFO, projectImpact } from '../../lib/impact';
import { SOURCE_GROUP_LABELS } from '../../lib/orgTypes';
import { useUrlState } from '../../lib/urlState';

const IMPACT_RANK = { high: '0', medium: '1', low: '2' };

/** A cell's text: plain-language names for coded fields, the computed impact. */
function cellText(r: CatalogueRecord, key: string): string {
  if (key === 'impact') return IMPACT_INFO[projectImpact(r)].label;
  if (key === 'decision_type') return DECISION_INFO[decisionOf(r)]?.short ?? decisionOf(r);
  if (key === 'source_group') return SOURCE_GROUP_LABELS[r.source_group] ?? safe(r.source_group);
  return safe(r[key as keyof CatalogueRecord]);
}

const COLUMN_LABELS: Record<string, string> = {
  country_label: 'Country',
  institution_name: 'Institution',
  institution_category: 'Organization type',
  role: 'Role',
  official_website: 'Website',
  tool_name: 'Tool',
  tool_category: 'Category',
  use_case: 'Use case',
  summary: 'Summary',
  evidence_strength: 'Evidence',
  source_type: 'Source type',
  source_group: 'Source',
  source_title: 'Source title',
  source_date: 'Source date',
  source_link: 'Source link',
  exact_snippet_or_quote: 'Quote',
  why_it_supports_the_claim: 'Justification',
  notes: 'Notes',
  dataset_origin: 'Dataset origin',
  decision_type: 'Grid decision',
  impact: 'Impact',
  decision_basis: 'Decision basis',
  project_id: 'Project ID',
  project_title: 'Project title',
  organizations: 'Organizations',
  countries: 'Countries',
  geo_scope: 'Scope',
  region_label: 'Region',
  sources: 'Sources',
};

const DEFAULT_COLUMNS: string[] = [
  'country_label',
  'institution_name',
  'tool_name',
  'tool_category',
  'decision_type',
  'impact',
  'evidence_strength',
  'source_link',
  'geo_scope',
];

const ALL_COLUMN_KEYS: string[] = [
  'country_label', 'institution_name', 'institution_category', 'role',
  'tool_name', 'tool_category', 'use_case', 'summary', 'evidence_strength',
  'source_type', 'source_group', 'source_title', 'source_date', 'source_link',
  'exact_snippet_or_quote', 'why_it_supports_the_claim', 'notes', 'dataset_origin',
  'decision_type', 'impact', 'decision_basis',
];

const PAGE_SIZE = 20;

interface DataTableProps {
  records: CatalogueRecord[];
}

/** The source's own link, or its archived copy when the link no longer works. */
function sourceHref(s: { link: string; archive?: string }): string {
  return s.archive || normalizeLink(s.link);
}

function normalizeLink(link: string): string {
  const trimmed = link.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function OrgList({ orgs }: { orgs: CatalogueRecord['organizations'] }) {
  return (
    <span>
      {orgs.map((o, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {o.name}
        </span>
      ))}
    </span>
  );
}

/** Sort orders offered on phones (no column headers to tap there). */
const PHONE_SORTS: [string, 'asc' | 'desc', string][] = [
  ['tool_name', 'asc', 'Tool (A–Z)'],
  ['country_label', 'asc', 'Country (A–Z)'],
  ['institution_name', 'asc', 'Institution (A–Z)'],
  ['impact', 'asc', 'Impact (highest first)'],
  ['decision_type', 'asc', 'Grid decision (A–Z)'],
];

/** One project as a stacked card (phones): who, which tool, where and when, what for, and its source. */
function ProjectCard({ r }: { r: CatalogueRecord }) {
  const src = r.sources.find((s) => s.link.trim() === safe(r.source_link).trim());
  const link = src ? sourceHref(src) : normalizeLink(safe(r.source_link));
  const who = r.organizations.length ? r.organizations.map((o) => o.name).join(', ') : safe(r.institution_name);
  return (
    <li className="py-3">
      <p className="text-sm text-ink-50">{who || '—'}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-400">
        <Link href={`/tools/${slug(r.tool_name)}`} className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 py-0.5 pl-1 pr-2.5 text-ink-200 hover:border-ink-500">
          <ToolLogo name={r.tool_name} size={16} />{r.tool_name}
        </Link>
        <span>{[r.country_label || r.countries.join(', '), projectDate(r)].filter(Boolean).join(' · ')}</span>
      </p>
      <p className="mt-1 text-xs text-ink-500">{cellText(r, 'decision_type')} · {cellText(r, 'impact')}</p>
      <p className="mt-1.5 flex items-center gap-4 text-xs">
        {link ? <a href={link} target="_blank" rel="noreferrer" className="source-link">{src?.archive ? 'Archived copy' : 'Source'} <ExternalLink size={12} /></a> : <span className="text-ink-500">No source link</span>}
        <a href={correctionUrl(r.project_id, safe(r.project_title))} target="_blank" rel="noreferrer" className="text-ink-500 hover:text-ink-300">Report error</a>
      </p>
    </li>
  );
}

export default function DataTable({ records }: DataTableProps) {
  // Columns, sort and page are kept in the URL, so a shared link opens the same table view.
  const [colsParam, setColsParam] = useUrlState('cols', DEFAULT_COLUMNS.join(','));
  const columns = colsParam.split(',').filter((c) => ALL_COLUMN_KEYS.includes(c));
  const setColumns = (f: (prev: string[]) => string[]) => setColsParam(f(columns).join(','));
  const [sortParam, setSortParam] = useUrlState('sort', 'tool_name');
  const sortKey = sortParam.replace(/^-/, '');
  const sortDir: 'asc' | 'desc' = sortParam.startsWith('-') ? 'desc' : 'asc';
  const setSort = (key: string, dir: 'asc' | 'desc') => setSortParam(`${dir === 'desc' ? '-' : ''}${key}`);
  const [pageParam, setPageParam] = useUrlState('page', '1');
  const page = Math.max(0, (Number(pageParam) || 1) - 1);
  const setPage = (f: number | ((p: number) => number)) => setPageParam(String((typeof f === 'function' ? f(page) : f) + 1));

  const sorted = useMemo(() => {
    const copy = [...records];
    copy.sort((a, b) => {
      let av: string, bv: string;
      if (sortKey === 'scope') {
        av = SCOPE_LABELS[(a.geo_scope as keyof typeof SCOPE_LABELS) ?? 'national'] ?? a.geo_scope;
        bv = SCOPE_LABELS[(b.geo_scope as keyof typeof SCOPE_LABELS) ?? 'national'] ?? b.geo_scope;
      } else if (sortKey === 'organizations') {
        av = a.organizations.map(o => o.name).join(', ');
        bv = b.organizations.map(o => o.name).join(', ');
      } else if (sortKey === 'countries') {
        av = a.countries.join(', ');
        bv = b.countries.join(', ');
      } else if (sortKey === 'impact') {
        av = IMPACT_RANK[projectImpact(a)];
        bv = IMPACT_RANK[projectImpact(b)];
      } else {
        av = cellText(a, sortKey).toLowerCase();
        bv = cellText(b, sortKey).toLowerCase();
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [records, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(clampedPage * PAGE_SIZE, clampedPage * PAGE_SIZE + PAGE_SIZE);

  function toggleSort(key: string) {
    setSort(key, key === sortKey && sortDir === 'asc' ? 'desc' : 'asc');
    setPage(0);
  }

  function toggleColumn(key: string) {
    setColumns((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  }

  if (records.length === 0) {
    return <EmptyState />;
  }

  const chips = ALL_COLUMN_KEYS.map((key) => {
          const active = columns.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleColumn(key)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-ink-600 text-ink-100'
                  : 'border-ink-800 text-ink-400 hover:text-ink-200'
              }`}
            >
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-ink-50' : 'shadow-[inset_0_0_0_1px_var(--color-ink-500)]'}`} />
              {COLUMN_LABELS[key]}
            </button>
          );
        });

  return (
    <div className="flex flex-col gap-4">
      {/* Phones: the column picker folds into one closed disclosure (it was 20 chips before the first row). */}
      <details className="group md:hidden">
        <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-full border border-ink-700 px-3.5 text-xs text-ink-200 [&::-webkit-details-marker]:hidden">
          Columns ({columns.length}) <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="mt-2 text-xs text-ink-500">For the download and wider screens; the list below shows the essentials.</p>
        <div className="mt-2 flex flex-wrap gap-2">{chips}</div>
      </details>
      <div className="hidden flex-wrap gap-2 md:flex">{chips}</div>

      {/* Phones: one stacked card per project (the table showed two columns and scrolled sideways). */}
      <div className="md:hidden">
        <label className="flex items-center gap-2 text-xs text-ink-400">
          Sort
          <select value={`${sortKey}:${sortDir}`} onChange={(e) => { const [k, d] = e.target.value.split(':'); setSort(k, d as 'asc' | 'desc'); setPage(0); }}
            className="h-9 min-w-0 flex-1 rounded-full border border-ink-700 bg-ink-900/60 px-3 text-sm text-ink-100 outline-none focus:border-ink-50">
            {PHONE_SORTS.map(([k, d, label]) => <option key={`${k}:${d}`} value={`${k}:${d}`}>{label}</option>)}
            {!PHONE_SORTS.some(([k, d]) => k === sortKey && d === sortDir) && <option value={`${sortKey}:${sortDir}`}>{COLUMN_LABELS[sortKey] ?? sortKey} ({sortDir === 'asc' ? 'A–Z' : 'Z–A'})</option>}
          </select>
        </label>
        <ul className="mt-3 divide-y divide-ink-800 border-y border-ink-800">
          {pageRows.map((r, i) => <ProjectCard key={`${r.project_id}-${i}`} r={r} />)}
        </ul>
      </div>

      <div className="hidden overflow-x-auto border-y border-ink-800 md:block">
        <table className="min-w-full divide-y divide-ink-800 text-sm">
          <thead>
            <tr>
              {columns.map((key) => (
                <th
                  key={key}
                  onClick={() => toggleSort(key)}
                  className="cursor-pointer select-none whitespace-nowrap px-4 py-2.5 text-left text-xs font-medium text-ink-400 hover:text-ink-100"
                >
                  <span className="inline-flex items-center gap-1">
                    {COLUMN_LABELS[key]}
                    {sortKey === key ? (
                      sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                    ) : (
                      <ArrowUpDown size={12} className="opacity-30" />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-800/60">
            {pageRows.map((r, i) => (
              <tr key={`${r.project_id}-${i}`} className="hover:bg-ink-900/50">
                {columns.map((key) => {
                  if (key === 'source_link') {
                    const src = r.sources.find((s) => s.link.trim() === safe(r.source_link).trim());
                    const link = src ? sourceHref(src) : normalizeLink(safe(r.source_link));
                    return (
                      <td key={key} className="whitespace-nowrap px-4 py-2.5">
                        {link ? (
                          <a
                            href={link}
                            target="_blank"
                            rel="noreferrer"
                            className="source-link"
                          >
                            {src?.archive ? 'Archived copy' : 'Link'} <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="text-ink-500">—</span>
                        )}
                        <a
                          href={correctionUrl(r.project_id, safe(r.project_title))}
                          target="_blank"
                          rel="noreferrer"
                          title="Report an error in this entry"
                          className="ml-3 text-xs text-ink-500 hover:text-ink-300"
                        >
                          Report error
                        </a>
                      </td>
                    );
                  }
                  if (key === 'geo_scope') {
                    const scope = SCOPE_LABELS[(r.geo_scope as keyof typeof SCOPE_LABELS)] ?? r.geo_scope;
                    return (
                      <td key={key} className="whitespace-nowrap px-4 py-2.5 text-ink-300" title={scope}>
                        {scope}
                      </td>
                    );
                  }
                  if (key === 'organizations') {
                    return (
                      <td key={key} className="max-w-md px-4 py-2.5 text-ink-300">
                        <OrgList orgs={r.organizations} />
                      </td>
                    );
                  }
                  if (key === 'countries') {
                    return (
                      <td key={key} className="max-w-xs px-4 py-2.5 text-ink-300" title={r.countries.join(', ')}>
                        {r.countries.join(', ') || '—'}
                      </td>
                    );
                  }
                  if (key === 'sources') {
                    return (
                      <td key={key} className="max-w-xs px-4 py-2.5 text-ink-300">
                        {r.sources.length > 0 ? (
                          r.sources.map((s, j) => (
                            <span key={j} className={j > 0 ? 'block mt-1' : ''}>
                              {s.link ? (
                                <a href={sourceHref(s)} target="_blank" rel="noreferrer" className="text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">
                                  {s.title || s.link}
                                </a>
                              ) : (
                                s.title || '—'
                              )}
                              {s.link && s.archive && <span className="text-ink-400"> (archived copy)</span>}
                            </span>
                          ))
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  }
                  const value = cellText(r, key);
                  return (
                    <td key={key} className="max-w-xs truncate px-4 py-2.5 text-ink-300" title={value}>
                      {value || <span className="text-ink-500">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-500">
        <span>
          Page {clampedPage + 1} of {pageCount} &middot; {sorted.length} projects
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={clampedPage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border border-ink-800 px-3 py-1.5 font-medium text-ink-300 disabled:opacity-30"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={clampedPage >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            className="rounded-lg border border-ink-800 px-3 py-1.5 font-medium text-ink-300 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
