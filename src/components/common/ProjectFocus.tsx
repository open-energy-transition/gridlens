import { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import type { CatalogueRecord } from '../../types';
import { ESTIMATED_YEAR, projectDate } from '../../lib/dates';
import { DECISION_INFO, decisionOf } from '../../lib/insights';
import { IMPACT_INFO, projectImpact } from '../../lib/impact';
import { slug } from '../../lib/router';
import Link from './Link';
import { correctionUrl } from '../../lib/links';
import ToolLogo from './ToolLogo';

function host(link: string): string {
  try {
    return new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="mt-0.5 text-sm leading-snug text-ink-100">{children}</dd>
    </div>
  );
}


/**
 * One project opened from a chart (`/projects?focus=<project id>`): its facts, every source with its verbatim quote,
 * and a way back to the whole table. The shared filters are neither read nor changed.
 */
export default function ProjectFocus({ project: r, onClose }: { project: CatalogueRecord; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'start' });
  }, [r.project_id]);
  const text = r.summary.trim() || r.use_case.trim();
  const decision = decisionOf(r);
  const sources = r.sources.filter((s) => s.link.trim() || s.quote.trim());
  return (
    <article ref={box} id="project" aria-label={r.project_title || r.project_id} className="scroll-mt-24 border-l-2 border-brand-500 pl-4 sm:pl-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <h4 className="font-display min-w-0 max-w-3xl flex-1 basis-64 text-2xl leading-tight text-ink-50">{r.project_title || r.project_id}</h4>
        <button type="button" onClick={onClose}
          className="flex min-h-11 shrink-0 items-center gap-1.5 text-sm text-ink-100 underline decoration-ink-600 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500">
          <X size={15} className="text-ink-400" aria-hidden="true" />Show all projects
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 @3xl:flex @3xl:flex-wrap @3xl:gap-x-12">
        <Fact label="Tool">
          <Link href={`/tools/${slug(r.tool_name)}`} className="-my-3 inline-flex min-h-11 items-center gap-2 underline decoration-ink-600 underline-offset-4 hover:decoration-brand-500">
            <ToolLogo name={r.tool_name} size={20} />{r.tool_name}
          </Link>
        </Fact>
        <Fact label="Date"><span className="tabular" title={r.year_estimated ? ESTIMATED_YEAR : undefined}>{projectDate(r)}</span></Fact>
        <Fact label="Impact">{IMPACT_INFO[projectImpact(r)].label}</Fact>
        <Fact label="Grid decision">{DECISION_INFO[decision]?.short ?? decision}</Fact>
        {r.decision_also && <Fact label="Also informs">{DECISION_INFO[r.decision_also]?.short ?? r.decision_also}</Fact>}
        <div className="col-span-2 @3xl:max-w-md">
          <dt className="text-xs text-ink-500">{r.countries.length === 1 ? 'Country' : 'Countries'}</dt>
          <dd className="mt-0.5 text-sm leading-snug text-ink-100">{r.countries.join(', ') || r.country_label}</dd>
        </div>
        <div className="col-span-2 @3xl:basis-full">
          <dt className="text-xs text-ink-500">{r.organizations.length === 1 ? 'Organization' : 'Organizations'}</dt>
          <dd className="mt-0.5 max-w-3xl text-sm leading-snug text-ink-100">
            {r.organizations.map((o, i) => (
              <span key={o.name}>
                {i > 0 && <span className="text-ink-500"> · </span>}
                {o.name}
                {o.role !== 'direct_user' && <span className="text-ink-400"> ({o.role.replace(/_/g, ' ')})</span>}
              </span>
            ))}
          </dd>
        </div>
      </dl>
      {text && <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-300">{text}</p>}
      <ol className="mt-5 space-y-5">
        {sources.map((s, i) => (
          <li key={i}>
            <figure>
              {s.quote.trim() && (
                <blockquote cite={s.link} className="font-display max-w-4xl text-pretty text-xl leading-[1.35] text-ink-50 @3xl:text-2xl">
                  <span className="text-brand-400" aria-hidden="true">“</span>{s.quote.trim()}<span className="text-brand-400" aria-hidden="true">”</span>
                </blockquote>
              )}
              <figcaption className="flex flex-wrap items-center gap-x-5 text-sm">
                {s.link.trim() ? (
                  <a href={s.archive || (/^https?:\/\//i.test(s.link.trim()) ? s.link.trim() : `https://${s.link.trim()}`)} target="_blank" rel="noreferrer" className="source-link min-h-11 min-w-0">
                    <span className="min-w-0 break-words">{s.archive ? 'Archived copy: ' : 'Source: '}{s.title.trim() || host(s.link)}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ) : <span className="text-ink-300">{s.title}</span>}
                <span className="text-xs text-ink-500">{[s.link.trim() && s.title.trim() ? host(s.link) : '', s.date].filter(Boolean).join(' · ')}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>
      {!!(r.llm_search?.length || r.llm_review?.length) && (
        <p className="mt-4 text-xs text-ink-500">
          Found with: {r.llm_search?.join(', ') || 'unknown'} · Checked with: {r.llm_review?.join(', ') || 'unknown'}
        </p>
      )}
      <p className="mt-2 text-xs text-ink-500">
        <span className="tabular">{r.project_id}</span>
        {' · '}
        <a href={correctionUrl(r.project_id, r.project_title)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline decoration-ink-700 underline-offset-4 hover:text-ink-300">Report an error</a>
      </p>
    </article>
  );
}
