import { DECISION_TYPES } from './insights';
import { ORG_GROUPS } from './orgTypes';
import { TOOLS } from './tools';
import { GROUP_BY, REGIONS, describe, groupByOf, queryFromJson, type AskAnswer, type AskQuery, type OrgIndex } from './ask';
import { rankProjects } from './impact';
import type { CatalogueRecord } from '../types';

/**
 * Optional AI for the Ask page: the reader's own model reads the question and proposes a query (filters only).
 * The browser calls the reader's chosen endpoint directly; GridLens has no server and never sees the question or key.
 * The proposal is checked against the vocabulary (queryFromJson) and run locally, so the AI cannot add facts.
 */

export type ProviderKind = 'openai' | 'anthropic';

export interface Provider {
  kind: ProviderKind;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export const PRESETS: (Omit<Provider, 'apiKey'> & { local: boolean; needsKey: boolean; hint: string })[] = [
  { kind: 'openai', label: 'Ollama (this computer)', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b', local: true, needsKey: false,
    hint: 'Start Ollama with OLLAMA_ORIGINS set to this site, e.g. OLLAMA_ORIGINS=https://gridlens.org ollama serve.' },
  { kind: 'openai', label: 'LM Studio (this computer)', baseUrl: 'http://localhost:1234/v1', model: 'local-model', local: true, needsKey: false,
    hint: 'In LM Studio, start the local server and enable CORS.' },
  { kind: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', local: false, needsKey: true,
    hint: 'Your question goes to OpenAI with your key.' },
  { kind: 'anthropic', label: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-haiku-4-5', local: false, needsKey: true,
    hint: 'Your question goes to Anthropic with your key.' },
  { kind: 'openai', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', local: false, needsKey: true,
    hint: 'Your question goes to OpenRouter with your key.' },
  { kind: 'openai', label: 'Other (OpenAI-compatible)', baseUrl: '', model: '', local: false, needsKey: false,
    hint: 'Any endpoint that speaks the OpenAI chat API.' },
];

export function systemPrompt(countries: string[]): string {
  return [
    'You translate questions about GridLens into a JSON query. GridLens is a catalogue of projects in which organizations',
    'used energy-system and power-grid modelling tools. Do not answer the question; the app computes the answer from the data.',
    'Reply with one JSON object only, using only the allowed values below; leave a field out when the question does not say.',
    '{"tools": [...], "organizations": [...], "countries": [...], "region": "...", "exclude_region": "...", "exclude_countries": [...],',
    ' "organization_types": [...], "decisions": [...], "license": "open_source" | "proprietary", "year_from": 2020, "year_to": 2024, "group_by": "..."}',
    'organizations: names or short forms of specific organizations the question mentions (e.g. "Eskom", "AEMO"), as written.',
    'exclude_region / exclude_countries: for "outside …", "except …". year_from/year_to: inclusive; "in 2023" sets both.',
    'compare_by: "tool" | "country" | "organization" when the question compares two or more of them (list them in that field).',
    `tools (name: developer, licence): ${TOOLS.map((t) => `${t.name}: ${t.vendor}, ${t.license.replace('_', ' ')}`).join('; ')}`,
    `region (use instead of countries for a continent or region): ${Object.keys(REGIONS).join(', ')}`,
    `organization_types: ${ORG_GROUPS.filter((g) => g.id !== 'other').map((g) => `${g.id} (${g.label})`).join(', ')}`,
    `decisions: ${DECISION_TYPES.filter((d) => d !== 'Not specified').join('; ')}`,
    `group_by (what the answer lists): ${GROUP_BY.join(', ')}. "Which tools …" → tool, "who …" / "which regulators …" → organization,`,
    '"where …" → country, "for what …" → decision, "trend" → year.',
    'List at most 10 countries; for more, use one region or leave the place out. Keep the JSON short.',
    `countries (exact spelling): ${countries.join(', ')}`,
  ].join('\n');
}

function firstJson(text: string): unknown {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('The model did not return a query.');
  return JSON.parse(m[0]);
}

/** One chat turn with the reader's model; throws with a readable message on network, CORS or key problems. */
async function chat(provider: Provider, system: string, user: string, maxTokens: number, signal?: AbortSignal): Promise<string> {
  const base = provider.baseUrl.replace(/\/+$/, '');
  let res: Response;
  try {
    if (provider.kind === 'anthropic') {
      res = await fetch(`${base}/messages`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-api-key': provider.apiKey, 'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: provider.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
      });
    } else {
      res = await fetch(`${base}/chat/completions`, {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', ...(provider.apiKey ? { authorization: `Bearer ${provider.apiKey}` } : {}) },
        body: JSON.stringify({ model: provider.model, temperature: 0, max_tokens: maxTokens,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      });
    }
  } catch {
    throw new Error(`Could not reach ${base}. For a model on your computer, check that it is running and allows this site (CORS).`);
  }
  if (!res.ok) throw new Error(`${provider.label} answered ${res.status}${res.status === 401 ? ' (check the key)' : ''}.`);
  const data = await res.json();
  const text: string = provider.kind === 'anthropic'
    ? (data.content ?? []).map((c: { text?: string }) => c.text ?? '').join('')
    : data.choices?.[0]?.message?.content ?? '';
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/** Ask the reader's model for a query. */
export async function interpret(question: string, provider: Provider, countries: string[], orgs: OrgIndex, signal?: AbortSignal): Promise<AskQuery> {
  const text = await chat(provider, systemPrompt(countries), question, 600, signal);
  const query = queryFromJson(firstJson(text), countries, new Date().getFullYear(), orgs);
  // Models often leave out what to list; read it from the question as the keyword mode does.
  return query.groupBy ? query : { ...query, groupBy: groupByOf(question, query.filters.toolName !== 'All', !!query.organizations?.length) };
}

export interface Summary {
  /** Sentences with citations as numbers: [{text, refs}] where refs index into `cited`. */
  parts: { text: string; ref?: number }[];
  cited: CatalogueRecord[];
}

const SUMMARY_SYSTEM = `You summarise search results from GridLens, a catalogue of projects in which organizations used energy-system
and grid modelling tools. Write 2-4 plain sentences that answer the reader's question from the projects given: patterns, who, for what,
notable examples. Use ONLY the facts below; do not add knowledge of your own. Cite projects by their id in square brackets, e.g. [P3],
after the claim they support. Do not state counts other than the totals given. Do not use lists or headings.`;

/** A short, cited summary of the projects an answer found; citations to projects that are not in the list are dropped. */
export async function summarize(question: string, query: AskQuery, answer: AskAnswer, provider: Provider, signal?: AbortSignal): Promise<Summary> {
  const shown = rankProjects(answer.records).slice(0, 30);
  const lines = shown.map((r, i) => [
    `[P${i + 1}] ${r.project_title || r.source_title}`, `tool: ${r.tool_name}`,
    `organizations: ${r.organizations.slice(0, 4).map((o) => `${o.name} (${o.role.replace('_', ' ')})`).join('; ')}`,
    `country: ${r.country_label}`, r.year ? `year: ${r.year}${r.year_estimated ? ' (estimated)' : ''}` : '', `decision: ${r.decision_type || 'Not specified'}`,
    (r.summary || r.use_case || '').slice(0, 220),
  ].filter(Boolean).join(' | '));
  const user = `Question: ${question}\nFilters applied: ${describe(query).join(', ')}\nTotals: ${answer.projects} projects, ${answer.organizations} organizations, ${answer.countries} countries.`
    + (answer.groups.length ? `\nTop: ${answer.groups.slice(0, 8).map((g) => `${g.label} (${g.count})`).join(', ')}` : '')
    + `\n\nProjects (the ${shown.length} most relevant of ${answer.projects}):\n${lines.join('\n')}`;
  const text = await chat(provider, SUMMARY_SYSTEM, user, 500, signal);
  const cited: CatalogueRecord[] = [];
  const parts: Summary['parts'] = [];
  let last = 0;
  for (const m of text.matchAll(/\s*\[P(\d+)\]/g)) {
    parts.push({ text: text.slice(last, m.index) });
    const r = shown[Number(m[1]) - 1];
    if (r) {
      if (!cited.includes(r)) cited.push(r);
      parts.push({ text: '', ref: cited.indexOf(r) + 1 });
    }
    last = (m.index ?? 0) + m[0].length;
  }
  parts.push({ text: text.slice(last) });
  return { parts: parts.filter((p) => p.text || p.ref), cited };
}
