import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useChart } from '../lib/chartFilters';
import { useUrlState } from '../lib/urlState';
import { pickQuote, quoteOf, quoteOrder } from '../lib/quotes';
import { usersOf } from '../lib/orgTypes';
import { projectHref, slug } from '../lib/router';
import Link from '../components/common/Link';
import type { Filters } from '../types';
import ChartCard from '../components/chart/ChartCard';
import EmptyState from '../components/common/EmptyState';
import ToolLogo from '../components/common/ToolLogo';

/** The first few of a list, then how many more there are. */
function some(items: string[], max: number): string {
  return items.length > max ? `${items.slice(0, max).join(', ')} and ${items.length - max} more` : items.join(', ');
}

function host(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'col-span-2 @3xl:max-w-md' : ''}>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-0.5 text-sm leading-snug text-ink-100">{children}</dd>
    </div>
  );
}

const LINK = 'inline-flex min-h-11 items-center gap-1 text-ink-200 underline decoration-ink-600 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500';
// On a tool page the tool is given: its filter and the licence filter do not apply.
const TOOL_IGNORE: (keyof Filters)[] = ['toolName', 'license'];
const NONE: (keyof Filters)[] = [];

/**
 * One project's verbatim quote with its facts and links, for one tool (a tool page) or for all. A visit starts at a
 * random quote among those the shared filters select; "Another quote" moves on and keeps the shown one in the URL
 * (?quote=<project id>).
 */
export default function Sources({ tool }: { tool?: string }) {
  const id_ = tool ? 'tool-sources' : 'sources';
  const ignore = tool ? TOOL_IGNORE : NONE;
  const { records: shared } = useChart(id_, ignore);
  const records = useMemo(() => (tool ? shared.filter((r) => r.tool_name === tool) : shared), [shared, tool]);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const [id, setId] = useUrlState('quote', '');
  const order = useMemo(() => quoteOrder(records, seed), [records, seed]);
  const pick = pickQuote(order, id);
  const r = pick?.current;
  const quote = r ? quoteOf(r) : '';
  const source = r?.sources[0];
  const orgs = r ? [...new Set(usersOf(r.organizations).map((o) => o.name))] : [];
  return (
    <ChartCard
      id={id_}
      title="From the sources"
      years
      undatedNote={false}
      ignore={ignore}
      className="h-full"
      data={() => order.map((p) => ({
        project_id: p.project_id, tool: p.tool_name, organizations: usersOf(p.organizations).map((o) => o.name).join('; '),
        countries: p.countries.join('; '), year: p.year, project: p.project_title, quote: quoteOf(p), source: p.sources[0]?.link,
      }))}
      actions={pick && (
        <div className="flex items-center gap-4 text-sm">
          {order.length > 1 && (
            <button type="button" onClick={() => setId(pick.next.project_id)}
              className="group flex min-h-11 items-center gap-1.5 text-ink-100 underline decoration-ink-600 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500">
              Another quote<ArrowRight size={15} className="text-ink-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-400 motion-reduce:transition-none" aria-hidden="true" />
            </button>
          )}
          <span className="text-xs text-ink-500"><span className="tabular">{order.length.toLocaleString('en')}</span> {order.length === 1 ? 'quote' : 'quotes'}</span>
        </div>
      )}
    >
      {!r || !source ? (
        <EmptyState title="No quote matches these filters" />
      ) : (
        <div aria-live="polite">
        <figure key={r.project_id} className="quote-in pb-1 pt-2">
          <blockquote cite={source.link}
            className={`font-display max-w-5xl text-pretty leading-[1.3] text-ink-50 ${quote.length > 190 ? 'text-[1.35rem] @3xl:text-[1.75rem]' : 'text-[1.6rem] @3xl:text-[2.1rem]'}`}>
            <span className="text-brand-400" aria-hidden="true">“</span>{quote}<span className="text-brand-400" aria-hidden="true">”</span>
          </blockquote>
          <figcaption className="mt-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 @3xl:flex @3xl:flex-wrap @3xl:gap-x-12">
              {!tool && (
                <Fact label="Tool">
                  <Link href={`/tools/${slug(r.tool_name)}`} className="-my-3 inline-flex min-h-11 items-center gap-2 underline decoration-ink-600 underline-offset-4 hover:decoration-brand-500">
                    <ToolLogo name={r.tool_name} size={20} />{r.tool_name}
                  </Link>
                </Fact>
              )}
              <Fact label="Year"><span className="tabular">{r.year}</span></Fact>
              <Fact label={orgs.length === 1 ? 'Organization' : 'Organizations'} wide>{some(orgs, 3)}</Fact>
              <Fact label={r.countries.length === 1 ? 'Country' : 'Countries'} wide>{some(r.countries, 3) || r.country_label}</Fact>
              <div className="col-span-2 @3xl:basis-full">
                <dt className="text-xs text-ink-500">Project</dt>
                <dd className="mt-0.5 max-w-3xl text-sm leading-snug text-ink-100">{r.project_title}</dd>
              </div>
            </dl>
            <p className="mt-3 flex flex-wrap gap-x-7 text-sm">
              <a href={source.link} target="_blank" rel="noreferrer" className="source-link min-h-11">
                Source: {host(source.link)}<ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <Link href={projectHref(r.project_id)} className={LINK}>
                Open in the projects table<ArrowRight size={14} className="text-ink-400" aria-hidden="true" />
              </Link>
            </p>
          </figcaption>
        </figure>
        </div>
      )}
    </ChartCard>
  );
}
