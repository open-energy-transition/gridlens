import { useId, type CSSProperties } from 'react';
import { Link } from '../../lib/router';
import { LEVEL_INFO, type Coverage, type Level } from '../../lib/coverage';
import { formatDate } from '../../lib/dates';

/** Plus Jakarta Sans cap height (em) and the letter's size in the ring's 20-unit view box. */
const CAP = 0.75;
const LETTER = 11.6;

/**
 * The ring of a coverage level with its initial (B, S, G, D), both in the level's metal colour. Bronze, Silver and Gold
 * rings run light → base → shade so they read as metal (Gold is not a flat amber); Diamond gets a white sparkle.
 * A ring, not a filled dot: filled dots mean the licence (open source / proprietary) everywhere else.
 *
 * Optical alignment (`.level-dot` in index.css): the box has no text of its own (the letter is SVG text centred on its
 * cap height), so its baseline is its bottom edge; it sits on the line's baseline (inline, or `items-baseline` in a
 * flex row) and is shifted so the ring's centre is at half the cap height of the text around it.
 */
export function LevelDot({ level, size = 8, className = '' }: { level: Level; size?: number; className?: string }) {
  const id = `lv${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const d = Math.max(13, size + 5);
  const info = LEVEL_INFO[level];
  const stroke = 1.5 * (20 / d); // 1.5 CSS px in the 20-unit view box
  return (
    <span className={`level-dot ${className}`} style={{ width: d, height: d, '--d': `${d}px` } as CSSProperties} aria-hidden="true">
      <svg className="absolute inset-0 overflow-visible" width={d} height={d} viewBox="0 0 20 20">
        {info.ring && (
          <defs>
            <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1">
              <stop offset="0" stopColor={info.ring[0]} /><stop offset="0.45" stopColor={info.ring[1]} /><stop offset="1" stopColor={info.ring[2]} />
            </linearGradient>
          </defs>
        )}
        <circle cx="10" cy="10" r={10 - stroke / 2} fill="none" stroke={info.ring ? `url(#${id})` : info.color} strokeWidth={stroke} />
        {level === 'diamond' && <path d="M16.6 -0.6 L17.5 2.5 L20.6 3.4 L17.5 4.3 L16.6 7.4 L15.7 4.3 L12.6 3.4 L15.7 2.5 Z" fill="#ffffff" />}
        <text x="10" y={10 + (CAP * LETTER) / 2} textAnchor="middle" fontSize={LETTER} fontWeight={600} fill={info.color} className="font-sans">{info.label[0]}</text>
      </svg>
    </span>
  );
}

function titleOf(what: 'country' | 'tool', c: Coverage) {
  const info = LEVEL_INFO[c.level];
  const parts = [`${info.label} coverage. ${what === 'country' ? info.country : info.tool}`];
  if (c.organizations) parts.push(`${c.organizations} organizations checked.`);
  if (c.searched) parts.push(`Last searched ${formatDate(c.searched)}.`);
  if (c.stale) parts.push('Lowered one level: the last search is over a year old.');
  if (c.verified) parts.push(`Reviewed by ${c.verified.by} (${c.verified.affiliation}), ${formatDate(c.verified.date)}.`);
  if (c.funding.length) parts.push(`Coverage work funded by ${c.funding.map((f) => `${f.funder} (${f.year})`).join(', ')}.`);
  return parts.join(' ');
}

/** "● Gold coverage", linking to the rules on the methodology page. */
export default function CoverageBadge({ what, coverage, prefix }: { what: 'country' | 'tool'; coverage: Coverage; prefix?: string }) {
  return (
    <Link href="/about#coverage" title={titleOf(what, coverage)}
      className="inline-flex shrink-0 items-baseline gap-1.5 text-xs text-ink-200 hover:text-ink-50">
      <LevelDot level={coverage.level} />
      {prefix && <span className="text-ink-400">{prefix}</span>}
      {LEVEL_INFO[coverage.level].label} coverage
    </Link>
  );
}

/** The level, what the next one needs, decision-makers found (countries) and who reviewed or funded the work. */
export function CoverageDetail({ what, coverage, next, decision }: {
  what: 'country' | 'tool';
  coverage: Coverage;
  next?: string;
  decision?: { checked: number; withProjects: number };
}) {
  return (
    <div className="space-y-1 text-xs text-ink-400">
      <CoverageBadge what={what} coverage={coverage} />
      {decision && (
        <p><span className="whitespace-nowrap">Decision-makers checked <span className="tabular text-ink-200">{decision.checked}</span></span><span className="mx-1.5 text-ink-600">·</span><span className="whitespace-nowrap">with a project <span className="tabular text-ink-200">{decision.withProjects}</span></span></p>
      )}
      {coverage.verified && <p>Reviewed by {coverage.verified.by}, {coverage.verified.affiliation} ({formatDate(coverage.verified.date)})</p>}
      {coverage.funding.length > 0 && <p>Coverage work funded by {coverage.funding.map((f) => `${f.funder} (${f.year})`).join(', ')}</p>}
      {next && <p className="text-ink-500">Next level: {next}</p>}
    </div>
  );
}