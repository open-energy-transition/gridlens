import BrushDots from '../components/common/BrushDots';
import { useEffect, useMemo, useRef, useState, type FormEvent, type Ref } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Cpu, Lock, Search, Sparkles } from 'lucide-react';
import type { CatalogueRecord } from '../types';
import Link from '../components/common/Link';
import { projectYear } from '../lib/dates';
import { filtersToSearch } from '../lib/filterParams';
import { buildOrgIndex, describe, parseQuestion, runCompare, runQuery, type AskAnswer, type AskQuery, type CompareColumn } from '../lib/ask';
import { valuesOf } from '../lib/multi';
import { PRESETS, interpret, summarize, type Provider, type Summary } from '../lib/askAi';
import { isLoveQuestion, LOVE_QUESTION } from '../lib/love';
import { isOpenSource } from '../lib/tools';
import LoveHearts from '../components/common/LoveHearts';
import DotBar, { DotUnit } from '../components/charts/DotBar';
import { OPEN_SOURCE } from '../lib/colors';
import { countRows } from '../lib/dots';
import { useFillIn, useWidth } from '../lib/dotHooks';

const EXAMPLES = [
  LOVE_QUESTION,
  'Which regulators use PLEXOS in Africa?',
  'Which open-source tools are used for transmission planning in Europe?',
  'Who uses PyPSA in India?',
  'How many grid operators use PowerFactory since 2020?',
  'Which tools are used for resource adequacy in the United States?',
  'What does Eskom use?',
  'Where are open-source tools used outside Europe?',
  'PSS/E projects per year',
  'PLEXOS vs PyPSA in Germany',
];

const STORE = 'gridlens-ask-provider';

function loadProvider(): Provider | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * The answer's lead: the three counts as big figures (the heading), then the rest as body text. With countries asked
 * for, it says that some projects also cover other countries (regional studies), which is why the country count can
 * be larger than the question's.
 */
function AnswerLead({ answer, query, headingRef }: { answer: AskAnswer; query: AskQuery; headingRef: Ref<HTMLHeadingElement> }) {
  if (!answer.projects) {
    return <h2 ref={headingRef} tabIndex={-1} className="font-display text-2xl leading-snug text-ink-50 outline-none">{answer.sentence}</h2>;
  }
  const n = (v: number, one: string, many: string) => (
    <span className="whitespace-nowrap"><span className="font-display text-4xl leading-none text-ink-50 [font-variant-numeric:lining-nums_tabular-nums]">{v.toLocaleString('en')}</span> <span className="text-base text-ink-300">{v === 1 ? one : many}</span></span>
  );
  const asked = valuesOf(query.filters.country);
  const place = query.region ?? (asked.length === 1 ? asked[0] : asked.length ? `${asked.length} countries asked about` : '');
  const others = asked.length && answer.countries > asked.length ? answer.countries - asked.length : 0;
  // The sentence's second part ("Most projects by tool: …") stays as body text.
  const at = answer.sentence.indexOf('Most projects by ');
  const rest = at >= 0 ? answer.sentence.slice(at) : '';
  const org = query.organizations?.length === 1 ? query.organizations[0] : '';
  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="flex flex-wrap items-baseline gap-x-6 gap-y-2 outline-none">
        {org && <span className="basis-full font-display text-xl text-ink-100">{org}</span>}
        {n(answer.projects, 'project', 'projects')}
        {!org && n(answer.organizations, 'organization', 'organizations')}
        {n(answer.countries, 'country', 'countries')}
      </h2>
      {(others > 0 || rest) && (
        <p className="mt-3 text-sm leading-relaxed text-ink-300">
          {others > 0 && <>{place && !query.region ? `${place} projects` : 'Projects'}, some of which also cover {others.toLocaleString('en')} other countr{others === 1 ? 'y' : 'ies'} (regional and multi-country studies). </>}
          {rest}
        </p>
      )}
    </>
  );
}

/** Ask the catalogue in plain words. Answers are computed in the browser; an AI is optional and the reader's own. */
export default function Ask({ catalogue }: { catalogue: CatalogueRecord[] }) {
  const countries = useMemo(() => [...new Set(catalogue.flatMap((r) => r.countries))].sort(), [catalogue]);
  const orgs = useMemo(() => buildOrgIndex(catalogue), [catalogue]);
  const read = (q: string) => parseQuestion(q, countries, new Date().getFullYear(), orgs);
  const [question, setQuestion] = useState(() => new URLSearchParams(window.location.search).get('ask') ?? '');
  const [love, setLove] = useState(() => isLoveQuestion(question));
  const [hearts, setHearts] = useState(love);
  const [query, setQuery] = useState<AskQuery | null>(() => (question && !love ? read(question) : null));
  const openProjects = useMemo(() => catalogue.filter((r) => isOpenSource(r.tool_name)).length, [catalogue]);
  const [provider, setProvider] = useState<Provider | null>(loadProvider);
  const [useAi, setUseAi] = useState(() => loadProvider() !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const answer = useMemo(() => (query ? runQuery(catalogue, query) : null), [catalogue, query]);
  const columns = useMemo(() => (query?.compare ? runCompare(catalogue, query) : []), [catalogue, query]);
  const [asked, setAsked] = useState('');
  const hasAnswer = !!(answer && query) || love;
  // After each question the answer's heading takes the focus (screen readers read it; phones scroll to it).
  const answerHeading = useRef<HTMLHeadingElement>(null);
  // A question in the link (?ask=) is answered on arrival: the same focus path runs, so it is announced too.
  const [askCount, setAskCount] = useState(() => (question ? 1 : 0));
  useEffect(() => {
    if (!askCount || busy) return;
    const h = answerHeading.current;
    if (!h) return;
    h.focus({ preventScroll: true });
    h.scrollIntoView({ block: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [askCount, busy, answer]);
  const [summary, setSummary] = useState<{ state: 'loading' | 'done' | 'error'; data?: Summary; error?: string } | null>(null);

  // With an AI connected, a short cited summary of the projects found; the facts and counts below stay the page's own.
  useEffect(() => {
    setSummary(null);
    if (!useAi || !provider || !query || !answer?.understood || !answer.projects || !asked) return;
    const ctrl = new AbortController();
    setSummary({ state: 'loading' });
    summarize(asked, query, answer, provider, ctrl.signal)
      .then((data) => setSummary({ state: 'done', data }))
      .catch((err) => { if (!ctrl.signal.aborted) setSummary({ state: 'error', error: (err as Error).message }); });
    return () => ctrl.abort();
  }, [answer, query, asked, useAi, provider]);
  const field = useRef<HTMLInputElement>(null);
  const askRef = useRef<(q: string) => void>(() => {});
  askRef.current = (q) => { void ask(q); };

  useEffect(() => {
    if (!question) field.current?.focus();
    const onAsk = (e: Event) => askRef.current((e as CustomEvent<string>).detail);
    window.addEventListener('gridlens:ask', onAsk);
    return () => window.removeEventListener('gridlens:ask', onAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function ask(text: string, e?: FormEvent) {
    e?.preventDefault();
    const q = text.trim();
    if (!q) return;
    setQuestion(q);
    setAsked(q);
    setAskCount((n) => n + 1);
    setError('');
    window.history.replaceState(null, '', `/ask?ask=${encodeURIComponent(q)}`);
    setLove(isLoveQuestion(q));
    if (isLoveQuestion(q)) {
      setQuery(null);
      setHearts(true);
      requestAnimationFrame(() => document.getElementById('love')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    if (useAi && provider) {
      setBusy(true);
      try {
        setQuery(await interpret(q, provider, countries, orgs));
      } catch (err) {
        setError(`${(err as Error).message} Answered with keyword search instead.`);
        setQuery(read(q));
      } finally {
        setBusy(false);
      }
    } else setQuery(read(q));
  }

  // The groups as rows of dots; with a long list only the first twelve are drawn.
  const maxGroup = Math.max(1, ...(answer?.groups.slice(0, 12).map((g) => g.count) ?? []));
  const [groupTrack, groupWidth] = useWidth<HTMLDivElement>();
  const [groupList, groupFill] = useFillIn<HTMLOListElement>();
  const groupLayout = groupWidth ? countRows(maxGroup, groupWidth) : null;
  return (
    <div className="mx-auto max-w-4xl pt-10 md:pt-14">
      <h1 className="font-display text-5xl text-ink-50">Ask GridLens</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">
        Ask about tools, organizations, countries and decisions. Answers are counted from the catalogue in your browser and link to
        their sources; your question is not sent anywhere unless you connect your own AI below.
      </p>

      <form onSubmit={(e) => ask(question, e)} className="mt-8 flex items-center gap-2.5">
        <label className="relative flex-1">
          <span className="sr-only">Your question</span>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            ref={field}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Which regulators use PLEXOS in Africa?"
            className="h-12 w-full rounded-full border border-ink-700 bg-ink-900/60 pl-11 pr-4 text-ink-50 placeholder:text-ink-400 focus:border-ink-50 focus:outline-none"
          />
        </label>
        <button type="submit" disabled={busy} aria-label={busy ? 'Asking…' : 'Ask'} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-950 transition-colors hover:bg-brand-500 hover:text-white disabled:opacity-60 ${busy ? 'animate-pulse' : ''}`}>
          <ArrowRight size={20} />
        </button>
      </form>


      {error && <p role="alert" className="mt-6 border-l-2 border-brand-500 pl-4 text-sm text-brand-200">{error}</p>}

      {hearts && <LoveHearts onDone={() => setHearts(false)} />}
      {love && (
        <section id="love" aria-live="polite" className="mt-8 max-w-3xl border-l-2 border-oss-400 pl-6">
          <p className="font-display text-6xl text-ink-50">Yes. <span className="text-oss-400">♥</span></p>
          <p className="mt-4 text-ink-200">
            {openProjects.toLocaleString('en')} projects in GridLens use an open-source tool, built and shared by people who wanted the grid to be
            modelled in the open. <button type="button" onClick={() => setHearts(true)} className="text-ink-50 underline decoration-oss-400 underline-offset-4 hover:text-oss-500">More hearts</button>
          </p>
          <Link href="/ask?ask=Which%20open-source%20tools%20are%20used%20most%3F" onClick={() => setTimeout(() => window.dispatchEvent(new CustomEvent('gridlens:ask', { detail: 'Which open-source tools are used most?' })))}
            className="mt-4 inline-flex items-center gap-1 text-sm text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">See which open-source tools are used most <ArrowUpRight size={15} /></Link>
        </section>
      )}

      {answer && query && !answer.understood && (
        <section aria-live="polite" className="card mt-6">
          <h2 ref={answerHeading} tabIndex={-1} className="font-display text-2xl text-ink-50 outline-none">I couldn’t find a tool, place, organization, topic or year in this question.</h2>
          <p className="mt-3 text-sm text-ink-400">
            Name at least one of them, for example a tool (PLEXOS, PyPSA), a country or region (Chile, Africa), an organization
            (Eskom, AEMO), a kind of organization (regulators, universities) or a purpose (transmission planning, resource adequacy).
            Freer wording works when you connect your own AI below.
          </p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {EXAMPLES.slice(1, 4).map((x) => (
              <li key={x}><button type="button" onClick={() => ask(x)} className="text-left text-ink-300 underline decoration-ink-700 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500">{x}</button></li>
            ))}
          </ul>
        </section>
      )}

      {answer && query && answer.understood && (
        <section aria-live="polite" className="card mt-6">
          {columns.length ? (
            <h2 ref={answerHeading} tabIndex={-1} className="font-display text-2xl leading-snug text-ink-50 outline-none">
              {columns.map((c) => `${c.label}: ${c.answer.projects.toLocaleString('en')} project${c.answer.projects === 1 ? '' : 's'}`).join(' · ')}
            </h2>
          ) : <AnswerLead answer={answer} query={query} headingRef={answerHeading} />}
          {summary && <AiSummary summary={summary} label={provider?.label ?? 'your AI'} total={answer.projects} />}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-500">Read as:</span>
            {describe(query).map((c) => <span key={c} className="rounded-full bg-ink-800 px-3 py-1 text-ink-200">{c}</span>)}
            {!describe(query).length && <span className="text-ink-400">the whole catalogue</span>}
            <Link href={`/projects${filtersToSearch(query.organizations?.length === 1 ? { ...query.filters, search: query.organizations[0] } : query.filters) || '?years=All'}`} className="ml-auto inline-flex items-center gap-1 text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">
              Open these projects <ArrowUpRight size={15} />
            </Link>
          </div>

          {columns.length > 0 && <Compare columns={columns} />}

          {!columns.length && answer.groups.length > 0 && (
            <>
            {groupLayout && <p className="mt-6 text-xs text-ink-500"><DotUnit unit={groupLayout.unit} one="project" color={OPEN_SOURCE} /></p>}
            <ol ref={groupList} className={`mt-2 space-y-1.5 ${groupFill}`}>
              {answer.groups.slice(0, 12).map((g, i) => (
                <li key={g.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_3rem]">
                  <span className="truncate text-ink-200" title={g.label}>{g.label}</span>
                  <span className="text-right tabular-nums text-ink-400 sm:order-last">{g.count}</span>
                  <div ref={i === 0 ? groupTrack : undefined} className="col-span-2 min-w-0 sm:col-span-1">
                    {groupLayout && <DotBar layout={groupLayout} index={i} label={`${g.label}: ${g.count} projects`} parts={[{ count: g.count, color: OPEN_SOURCE }]} />}
                  </div>
                </li>
              ))}
              {answer.groups.length > 12 && <li className="text-sm text-ink-500">and {answer.groups.length - 12} more</li>}
            </ol>
            </>
          )}

          {answer.examples.length > 0 && (
            <>
              <h3 className="font-display mt-10 text-xl text-ink-50">Examples with sources</h3>
              <ul className="mt-3 divide-y divide-ink-800/80">
                {answer.examples.map((r) => (
                  <li key={r.project_id} className="py-3">
                    <p className="text-ink-100">{r.project_title || r.source_title}</p>
                    <p className="mt-0.5 text-sm text-ink-400">
                      {r.tool_name} · {r.organizations.slice(0, 3).map((o) => o.name).join(', ')} · {r.country_label}{r.year ? ` · ${projectYear(r)}` : ''}
                    </p>
                    {r.sources[0]?.link && (
                      <a href={r.sources[0].link.split(';')[0]} target="_blank" rel="noreferrer" className="source-link mt-1 text-sm">
                        Source <ArrowUpRight size={14} />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      {/* Before a question: the examples under the field. After one: the answer comes first, the examples fold away. */}
      <details key={asked ? 'after' : 'before'} open={!hasAnswer} className="group mt-5">
        <summary className="cursor-pointer list-none text-sm text-ink-400 hover:text-ink-100 [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-ink-600 underline-offset-4">{hasAnswer ? 'More example questions' : 'Example questions'}</span>
        </summary>
        <ul className="mt-3 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
          {EXAMPLES.map((x) => (
            <li key={x} className="flex items-baseline gap-2.5">
              <span className="h-1 w-1 shrink-0 -translate-y-[3px] rounded-full bg-ink-500" aria-hidden="true" />
              <button type="button" onClick={() => ask(x)} className="text-left text-ink-300 underline decoration-ink-700 underline-offset-4 hover:text-ink-50 hover:decoration-brand-500">{x}</button>
            </li>
          ))}
        </ul>
      </details>

      <AiPanel provider={provider} useAi={useAi} setUseAi={setUseAi}
        setProvider={(p) => { setProvider(p); if (p) sessionStorage.setItem(STORE, JSON.stringify(p)); else sessionStorage.removeItem(STORE); }} />

      <OwnAssistant />
    </div>
  );
}

function AiPanel({ provider, setProvider, useAi, setUseAi }: {
  provider: Provider | null; setProvider: (p: Provider | null) => void; useAi: boolean; setUseAi: (v: boolean) => void;
}) {
  const [preset, setPreset] = useState(() => Math.max(0, PRESETS.findIndex((p) => p.label === provider?.label)));
  const p = PRESETS[preset];
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? p.baseUrl);
  const [model, setModel] = useState(provider?.model ?? p.model);
  const [apiKey, setApiKey] = useState(provider?.apiKey ?? '');

  function pick(i: number) {
    setPreset(i);
    setBaseUrl(PRESETS[i].baseUrl);
    setModel(PRESETS[i].model);
  }
  const field = 'mt-1 w-full rounded-lg border border-ink-700 bg-ink-900/80 px-3 py-2 text-sm text-ink-50 focus:border-ink-50 focus:outline-none';
  return (
    <details className="card mt-10" open={useAi}>
      <summary className="flex cursor-pointer items-center gap-2 text-ink-100">
        <Cpu size={17} /> Connect your own AI (optional)
        {provider && useAi && <span className="ml-2 rounded-full bg-brand-500/15 px-2 py-0.5 text-xs text-brand-200">{provider.label}</span>}
      </summary>
      <p className="mt-3 text-sm text-ink-400">
        Without an AI, questions are read by keywords. An AI understands freer wording. It only chooses the filters; the numbers and
        projects still come from the catalogue. Your browser talks to the AI directly: GridLens has no server and never sees your
        question or key. The key is kept only in this browser tab.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-ink-300 sm:col-span-2">AI
          <select value={preset} onChange={(e) => pick(Number(e.target.value))} className={field}>
            {PRESETS.map((x, i) => <option key={x.label} value={i}>{x.label}{x.local ? ' (stays on your computer)' : ''}</option>)}
          </select>
        </label>
        <label className="text-sm text-ink-300">Address<input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className={field} /></label>
        <label className="text-sm text-ink-300">Model<input value={model} onChange={(e) => setModel(e.target.value)} className={field} /></label>
        <label className="text-sm text-ink-300 sm:col-span-2">Key{p.needsKey ? '' : ' (if your server needs one)'}
          <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} className={field} />
        </label>
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs text-ink-500"><Lock size={13} className="mt-0.5 shrink-0" />{p.hint}</p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => { setProvider({ kind: p.kind, label: p.label, baseUrl, model, apiKey }); setUseAi(true); }}
          className="rounded-lg bg-ink-50 px-4 py-2 text-sm font-medium text-ink-950 hover:bg-brand-500 hover:text-white">Use this AI</button>
        {provider && (
          <button type="button" onClick={() => { setProvider(null); setUseAi(false); setApiKey(''); }}
            className="rounded-lg border border-ink-700 px-4 py-2 text-sm text-ink-200 hover:border-ink-500">Disconnect and forget key</button>
        )}
      </div>
    </details>
  );
}

const PROMPT = `You answer questions about GridLens (https://gridlens.org), an open record of which energy-system and grid modelling tools organizations use. First read https://gridlens.org/llms.txt, then load the projects file it links (JSON or CSV) and analyse it with code.
Rules: count and list only what is in the data, never from memory; organizations with role "subject_of_study" are not users; give the source link of every project you mention; say so when nothing matches.
My question: `;

/** For readers who prefer their own assistant: a prompt that points it at the data and the counting rules. */
function OwnAssistant() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(PROMPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <details className="card mt-4">
      <summary className="flex cursor-pointer items-center gap-2 text-ink-100"><Sparkles size={17} /> Use GridLens in ChatGPT, Claude or another assistant</summary>
      <p className="mt-3 text-sm text-ink-400">
        Copy this prompt into an assistant that can read web pages and run code, then add your question. It points the assistant
        at the data (described in <a href="/llms.txt" target="_blank" rel="noreferrer" className="text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">llms.txt</a>) and at the rules GridLens counts by.
      </p>
      <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-ink-800 bg-ink-900/70 p-3 text-xs leading-relaxed text-ink-300">{PROMPT}</pre>
      <button type="button" onClick={copy} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-ink-700 px-3 py-1.5 text-sm text-ink-200 hover:border-ink-500">
        {copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy prompt</>}
      </button>
    </details>
  );
}

/** Side by side: the same question for each compared tool, country or organization. */
function Compare({ columns }: { columns: CompareColumn[] }) {
  const list = (title: string, rows: { label: string; count: number }[]) => rows.length > 0 && (
    <div className="mt-4">
      <p className="text-xs text-ink-400">{title}</p>
      <ol className="mt-1.5 space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="flex justify-between gap-3"><span className="truncate text-ink-200" title={r.label}>{r.label}</span><span className="tabular-nums text-ink-400">{r.count}</span></li>
        ))}
      </ol>
    </div>
  );
  return (
    <div className={`mt-8 grid gap-x-10 gap-y-8 ${columns.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      {columns.map((c) => (
        <div key={c.label} className="border-t border-ink-700 pt-4">
          <p className="font-display text-2xl text-ink-50">{c.label}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {[[c.answer.projects, 'projects'], [c.answer.organizations, 'organizations'], [c.answer.countries, 'countries']].map(([v, l]) => (
              <div key={l}><dd className="font-mono text-lg text-ink-50">{Number(v).toLocaleString('en')}</dd><dt className="text-[11px] text-ink-400">{l}</dt></div>
            ))}
          </dl>
          {list('Top organizations', c.orgs)}
          {list('Top decisions', c.decisions)}
          {list('Top countries', c.countries)}
        </div>
      ))}
    </div>
  );
}

/** The AI's cited summary: every [n] links to a project the page found; the label says who wrote it. */
function AiSummary({ summary, label, total }: { summary: { state: string; data?: Summary; error?: string }; label: string; total: number }) {
  return (
    <div className="mt-5 border-l-2 border-brand-500 pl-4">
      <p className="flex items-center gap-2 text-xs text-brand-200">
        <Sparkles size={14} /> AI summary · {label}
      </p>
      {summary.state === 'loading' && <p className="mt-2 animate-pulse text-sm text-ink-400">Summarising the projects found…</p>}
      {summary.state === 'error' && <p className="mt-2 text-sm text-brand-200">No summary: {summary.error}</p>}
      {summary.state === 'done' && summary.data && (
        <>
          <p className="mt-2 leading-relaxed text-ink-100">
            {summary.data.parts.map((p, i) => p.ref
              ? <a key={i} href={`#cite-${p.ref}`} className="ml-0.5 align-super text-[11px] text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500">[{p.ref}]</a>
              : <span key={i}>{p.text}</span>)}
          </p>
          {summary.data.cited.length > 0 && (
            <ol className="mt-3 space-y-1 text-xs text-ink-400">
              {summary.data.cited.map((r, i) => (
                <li key={r.project_id} id={`cite-${i + 1}`}>
                  [{i + 1}] {r.sources[0]?.link
                    ? <a href={r.sources[0].link.split(';')[0]} target="_blank" rel="noreferrer" className="text-ink-300 underline decoration-ink-600 underline-offset-2 hover:text-ink-100">{r.project_title || r.source_title}</a>
                    : r.project_title || r.source_title} · {r.tool_name} · {r.country_label}{r.year ? ` · ${projectYear(r)}` : ''}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-3 text-[11px] text-ink-500">Written by your AI from the {Math.min(30, total)} most relevant of the {total.toLocaleString('en')} projects below. It can be wrong; the counts and sources below are GridLens’ own.</p>
        </>
      )}
    </div>
  );
}
