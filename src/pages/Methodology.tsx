import BrushDots from '../components/common/BrushDots';
import type { CatalogueRecord } from '../types';
import { TOOLS } from '../lib/tools';
import { IMPACT_INFO, IMPACT_ORDER } from '../lib/impact';
import { THIS_YEAR, TIMELINE_FROM } from '../lib/timeline';
import Link from '../components/common/Link';
import { REPO } from '../lib/links';
import AboutTabs from './AboutTabs';
import { checkedCountries, countByLevel, LEVEL_INFO, LEVELS, STALE_MONTHS, toolCoverages } from '../lib/coverage';
import { LevelDot } from '../components/common/CoverageBadge';

const a = 'text-ink-50 underline decoration-ink-500 underline-offset-2 hover:decoration-brand-500';

const CONTENTS = [
  ['purpose', 'About'],
  ['scope', 'What counts as use'],
  ['sources', 'How projects are found'],
  ['checks', 'How projects are checked'],
  ['coverage', 'Coverage levels'],
  ['model', 'Projects and dates'],
  ['measures', 'Measures'],
  ['limits', 'Limits'],
  ['contributions', 'Code contributions'],
  ['corrections', 'Corrections and licence'],
] as const;

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="font-display text-3xl text-ink-50">{title}</h2>
      <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-300 [&_strong]:font-medium [&_strong]:text-ink-100">{children}</div>
    </section>
  );
}

function List({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5">{children}</ul>;
}

/** About GridLens, and how the data is collected, checked and measured. */
export default function Methodology({ catalogue }: { catalogue: CatalogueRecord[] }) {
  const countries = new Set(catalogue.flatMap((r) => r.countries)).size;
  const dated = catalogue.filter((r) => r.year).length;
  const tools = toolCoverages(catalogue);
  const checked = checkedCountries();
  return (
    <div>
      <AboutTabs current="/about" />
      <h1 className="font-display mt-10 max-w-3xl text-5xl leading-tight text-ink-50">How GridLens knows who uses which tool</h1>
      <BrushDots wide className="mt-5" />
      <p className="mt-5 max-w-2xl text-lg text-ink-300">
        Every project rests on a public source and a quote found word for word on it.
      </p>

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[14rem_1fr] lg:gap-12">
        <nav aria-label="Contents" className="lg:sticky lg:top-24 lg:self-start">
          <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm lg:block lg:space-y-2">
            {CONTENTS.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} className="flex items-baseline gap-3 text-ink-400 hover:text-ink-100"><span className="h-1 w-1 shrink-0 -translate-y-[3px] rounded-full bg-ink-500" aria-hidden="true" />{label}</a></li>
            ))}
          </ol>
        </nav>

        <div className="max-w-3xl space-y-12">
          <Block id="purpose" title="About">
            <p>
              GridLens records which organizations use which energy system and grid modelling tools, where, and for which
              grid decision. It holds {catalogue.length.toLocaleString('en')} projects in {countries} countries.
            </p>
            <p>
              It is built by <a className={a} href="https://openenergytransition.org/" target="_blank" rel="noreferrer">Open Energy Transition</a>,
              a non-profit that develops open-source energy system models. The same rules apply to every tool, open source or
              proprietary, and all data is public.
            </p>
          </Block>

          <Block id="scope" title="What counts as use">
            <p>
              GridLens tracks {TOOLS.length} tools: {TOOLS.map((t) => t.name).join(', ')}. A tool is added when public sources show
              grid operators, utilities, regulators or ministries in several countries using it
              (<a className={a} href={`${REPO}/issues/new?template=suggest_tool.yml`} target="_blank" rel="noreferrer">suggest a tool</a>).
            </p>
            <p><strong>Counted:</strong> an organization that</p>
            <List>
              <li>ran the tool, or bought, renewed or maintained its own licence (an award or purchase notice);</li>
              <li>commissioned a study made with it;</li>
              <li>is the tool’s vendor or developer and ran it for a study.</li>
            </List>
            <p><strong>Not counted:</strong></p>
            <List>
              <li>funders and data providers only;</li>
              <li>the utility or grid that was only studied (subject of study: shown with the project, not counted);</li>
              <li>training and course participants;</li>
              <li>bachelor and master theses and other student projects (PhD theses count);</li>
              <li>tools only cited, plans to use a tool, resellers;</li>
              <li>open or planned tenders, tenders seeking consultants and tender questions; job ads, CVs and LinkedIn or ORCID profiles, client lists, event listings;</li>
              <li>intervenor consultants modelling another organization’s system.</li>
            </List>
            <p>Organizations only, not individuals.</p>
          </Block>

          <Block id="sources" title="How projects are found">
            <List>
              <li>Studies since 2010, searched country by country worldwide in many languages: web search engines, scholarly indexes such as <a className={a} href="https://openalex.org" target="_blank" rel="noreferrer">OpenAlex</a>, procurement and regulatory documents.</li>
              <li><strong>Organization by organization.</strong> For the larger countries, each grid operator, utility, regulator, ministry, research institute, university and consultancy is searched on its own for every tracked tool: its own reports and plan editions, its filings and procurement, papers by its staff, and studies in funders’ libraries (World Bank, ADB and others).</li>
              <li>Deeper passes: older studies back to 2010, and a US state-by-state search for EnCompass.</li>
              <li>Each tool page shows when its projects were last searched.</li>
            </List>
            <p>
              Sources are found and checked with large language models (open-weight models run on our own hardware and
              commercial models), following a published{' '}
              <a className={a} href={`${REPO}/blob/main/research/RESEARCH_PLAYBOOK.md`} target="_blank" rel="noreferrer">research playbook</a>.
              Each entry names the models used for its search and its review (shown on each project and in the downloads),
              and a script checks each quote against its source where the page can be read. Only public sources are used.
            </p>
          </Block>

          <Block id="checks" title="How projects are checked">
            <List>
              <li><strong>Quote on the page.</strong> A script must find each candidate’s quote word for word on the source page.</li>
              <li><strong>One name per organization.</strong> Names are reviewed against the existing catalogue: one spelling per organization per country. A parent company and its subsidiary stay separate.</li>
              <li><strong>Blind source review.</strong> A second reviewer, who does not see why a row was found, re-reads every new source and keeps, corrects or drops the row.</li>
              <li><strong>Joint studies.</strong> When a study names several partners, each is credited; if the source does not say which partner ran the tool (for example in a paper’s author contributions), the credit is marked as low-strength evidence. A partner the source shows did not run the tool is not credited.</li>
              <li><strong>Final review</strong> of every new project before it is published.</li>
              <li><strong>Two independent reviews.</strong> In December 2026 every published row was checked against its source twice. Rows both reviews judged not to be use were unpublished; they stay in the data as candidates with the reason.</li>
              <li><strong>Dead links</strong> are replaced by archived copies.</li>
            </List>
          </Block>

          <Block id="coverage" title="Coverage levels">
            <p>
              How thoroughly each country and each tool has been searched. Charts filtered to one country or tool show its level.
            </p>
            <div className="divide-y divide-ink-800 border-y border-ink-800">
              <div className="hidden grid-cols-[7rem_1fr_1fr] gap-4 py-2 text-xs text-ink-500 sm:grid"><span>Level</span><span>Country</span><span>Tool</span></div>
              {LEVELS.map((l) => (
                <div key={l} className="grid grid-cols-1 gap-1 py-3 text-sm sm:grid-cols-[7rem_1fr_1fr] sm:gap-4">
                  <span className="inline-flex items-baseline gap-2 text-ink-100"><LevelDot level={l} size={10} />{LEVEL_INFO[l].label}</span>
                  <p><span className="text-xs text-ink-500 sm:hidden">Country · </span>{LEVEL_INFO[l].country}</p>
                  <p><span className="text-xs text-ink-500 sm:hidden">Tool · </span>{LEVEL_INFO[l].tool}</p>
                </div>
              ))}
            </div>
            <p>
              A level drops one step when its last search is more than {STALE_MONTHS} months old. Reviewers, including Open Energy
              Transition staff, are named with their affiliation and the date; a commercial vendor can send corrections but does not
              review its own tool (<a className={a} href={`${REPO}/issues/new?template=verify_coverage.yml`} target="_blank" rel="noreferrer">review a country or tool</a>).
            </p>
            <p>
              <strong>Funding and independence.</strong> Searches and reviews can be <Link className={a} href="/about/support">funded</Link>.
              Funding pays for work, not for a level: the level follows these rules, funders have no say over which projects are
              found or kept, and they are named next to what they funded.
            </p>
            <p>
              <strong>Now:</strong> tools {countByLevel(tools).reverse().map((x) => `${x.count} ${LEVEL_INFO[x.level].label}`).join(', ')};
              countries {countByLevel(checked).reverse().map((x) => `${x.count} ${LEVEL_INFO[x.level].label}`).join(', ')}, every other country Bronze.
            </p>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
              {checked.map((c) => (
                <li key={c.name} className="flex items-baseline gap-2"><LevelDot level={c.level} />{c.name}</li>
              ))}
            </ul>
          </Block>
          <Block id="model" title="Projects and dates">
            <List>
              <li>One study is one <strong>project</strong>, with every organization involved and every country it covers. Recurring reports, such as a yearly adequacy outlook, count once per edition.</li>
              <li>A regional or global study appears under every country it covers.</li>
              <li>The <strong>year</strong> is when the study was published or carried out, from the source, Crossref or the page or PDF metadata. Page updates, copyright years and plan horizons (“to 2040”) are not used. Where no date is printed, the year may be estimated from the first web-archive capture of the document or its content; such years are shown as “≈2021”.</li>
              <li>{dated.toLocaleString('en')} of {catalogue.length.toLocaleString('en')} projects have a known year. Charts over time leave the others out and say how many.</li>
              <li>The overview shows the last 10 years ({TIMELINE_FROM}–{THIS_YEAR}). Older projects stay in the <Link className={a} href="/projects">projects table</Link>.</li>
            </List>
          </Block>

          <Block id="measures" title="Measures">
            <dl className="space-y-3">
              <div><dt className="font-medium text-ink-100">Adoption</dt><dd>Organizations with at least one project. Each organization counts once per tool.</dd></div>
              {IMPACT_ORDER.map((i) => (
                <div key={i}><dt className="font-medium text-ink-100">{IMPACT_INFO[i].label}</dt><dd>{IMPACT_INFO[i].description}</dd></div>
              ))}
              <div><dt className="font-medium text-ink-100">Decision-makers</dt><dd>Grid and system operators, utilities, regulators and ministries.</dd></div>
              <div><dt className="font-medium text-ink-100">Grid decision</dt><dd>The kind of decision a project supports, from the source. Marked “decision inferred” when the source does not state it. A project can also inform a second decision; filters find it under both, charts count the first.</dd></div>
              <div><dt className="font-medium text-ink-100">Evidence strength</dt><dd>How directly the source shows the use: high for the organization’s own document, medium for a vendor case study or third-party mention, low for indirect evidence, including joint studies that do not say which partner ran the tool.</dd></div>
            </dl>
          </Block>

          <Block id="limits" title="Limits">
            <List>
              <li><strong>Absence of evidence is not evidence of non-use.</strong> Many organizations never publish which tools they use.</li>
              <li>Counts reflect what organizations publish. Academia publishes more than grid operators and consultancies.</li>
              <li>More searching for a tool finds more projects, so growth over time partly reflects search depth.</li>
              <li>Counts are documented use, not market share. GridLens does not rate or recommend tools (<Link className={a} href="/about/legal">legal</Link>).</li>
            </List>
          </Block>

          <Block id="contributions" title="Code contributions">
            <p>
              For each open-source tool, GridLens reads the public repositories of the tool’s GitHub organizations and counts per
              person and month: merged pull requests, commits on the default branch (GitHub’s statistics cover the top 100 authors
              per repository), reviews of other people’s pull requests and issues opened. Bots and AI coding agents are left out.
              The approach follows OET’s <a className={a} href="https://openmod-tracker.org" target="_blank" rel="noreferrer">openmod-tracker</a>.
            </p>
            <p>
              A person counts for the organization in the <strong>Company field of their public GitHub profile</strong>; empty fields
              count for no one. The tool’s own GitHub organization is not an employer. No user names are published.
              Documentation, teaching, support and funding are not counted.
            </p>
            <p>
              <strong>To be counted</strong>, ask your developers to set that field, ideally to your organization’s GitHub handle
              (e.g. <code>@open-energy-transition</code>). Name variants: <Link className={a} href="/about/contact">tell us</Link> or edit{' '}
              <a className={a} href={`${REPO}/blob/main/data/contributor_orgs.json`} target="_blank" rel="noreferrer">data/contributor_orgs.json</a>.
            </p>
          </Block>

          <Block id="corrections" title="Corrections and licence">
            <p>
              Every project links its sources. Each row in the <Link className={a} href="/projects">projects table</Link> has a
              “Report error” link that opens a prefilled GitHub issue; changes are listed in the{' '}
              <Link className={a} href="/about/changelog">changelog</Link>.
            </p>
            <p>
              Data under <a className={a} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>,
              code under <a className={a} href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">MIT</a>.
            </p>
          </Block>
        </div>
      </div>
    </div>
  );
}
