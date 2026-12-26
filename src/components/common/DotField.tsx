import { useEffect, useMemo, useRef, useState } from 'react';
import type { CatalogueRecord } from '../../types';
import { dotAt, LABEL_GAP, packField } from '../../lib/field';
import { isOpenSource } from '../../lib/tools';
import { projectImpact, type Impact } from '../../lib/impact';
import { OPEN_SOURCE, PROPRIETARY } from '../../lib/colors';
import { dateKey, ESTIMATED_YEAR, projectDate } from '../../lib/dates';
import { Link, navigate, projectHref, slug } from '../../lib/router';

interface Dot { x: number; y: number; r: number; at: number; rec: CatalogueRecord }
/** Dots drawn in one colour and style, in the order they appear. */
interface DotSet { color: string; ring: boolean; dots: Dot[] }

/** Dot radius as a share of the spiral step: larger for projects closer to a real grid decision. */
const SIZE: Record<Impact, number> = { high: 0.66, medium: 0.5, low: 0.36 };
/** The field fills in once, from each disc's centre outwards. */
const GROW_MS = 2400;
const FADE_MS = 420;
/** Stroke of the rings that stand for projects with an unknown year. */
const RING = 0.9;

/**
 * Draws the dots that are appearing at time t on top of what is already there, and returns whether all are done.
 * A dot only grows, so nothing is cleared: `from` remembers, per set, how many dots are finished and need no more
 * drawing. A frame therefore costs a few hundred circles, not all of them (smooth on phones).
 */
function paintNew(ctx: CanvasRenderingContext2D, sets: DotSet[], from: number[], dpr: number, t: number): boolean {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineWidth = RING;
  sets.forEach((s, k) => {
    ctx.fillStyle = ctx.strokeStyle = s.color;
    ctx.beginPath();
    for (let i = from[k]; i < s.dots.length; i++) {
      const d = s.dots[i];
      const p = (t - d.at) / FADE_MS;
      if (p <= 0) break;
      // A growing dot stays a little inside its final edge, which is drawn once: repainting the same edge
      // every frame would thicken it. A ring appears at full size (a growing ring would fill itself in).
      if (s.ring && p < 1) continue;
      const r = s.ring ? d.r - RING / 2 : p >= 1 ? d.r : Math.max(0.2, (d.r - 0.6) * (1 - (1 - p) ** 3));
      ctx.moveTo(d.x + r, d.y);
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
    }
    if (s.ring) ctx.stroke();
    else ctx.fill();
    while (from[k] < s.dots.length && t - s.dots[from[k]].at >= FADE_MS) from[k]++;
  });
  return sets.every((s, k) => from[k] === s.dots.length);
}

/**
 * The catalogue as a field of dots: one dot per project, gathered into a disc per tool (oldest project at the
 * centre, unknown years as rings on the rim), coloured by licence and sized by impact. Drawn on a canvas; the
 * tool names are links.
 */
export default function DotField({ catalogue, className = '', interactive = true, labels = true }: {
  catalogue: CatalogueRecord[]; className?: string;
  /** Hovering shows a dot's project and clicking opens it. */
  interactive?: boolean;
  /** Tool names under the discs (off for the small social-media image). */
  labels?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<{ dot: Dot; touch: boolean } | null>(null);
  const [lit, setLit] = useState(false);
  const started = useRef<number | null>(null);

  useEffect(() => {
    const el = box.current!;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  // Each tool's projects, oldest first; projects with an unknown year come last (the disc's rim).
  const tools = useMemo(() => {
    const by = new Map<string, CatalogueRecord[]>();
    for (const r of catalogue) by.set(r.tool_name, [...(by.get(r.tool_name) ?? []), r]);
    for (const list of by.values()) list.sort((a, b) => Number(!a.year) - Number(!b.year) || dateKey(a.date, a.year).localeCompare(dateKey(b.date, b.year)));
    return by;
  }, [catalogue]);

  const { discs, sets, dots } = useMemo(() => {
    const small = size.w < 480;
    const layout = packField(
      [...tools].map(([name, list]) => ({ name, n: list.length, labelW: labels ? (name.length + String(list.length).length + 1) * (small ? 5.6 : 6.2) + 8 : 0 })),
      size.w, size.h, small ? 5 : 8,
    );
    const most = Math.max(1, ...layout.discs.map((d) => d.n));
    const dots: Dot[] = [];
    layout.discs.forEach((d, di) => {
      tools.get(d.name)!.forEach((rec, k) => {
        const p = dotAt(k, layout.step, di * 1.7);
        dots.push({ x: d.x + p.x, y: d.y + p.y, r: Math.max(0.6, layout.step * SIZE[projectImpact(rec)]), at: GROW_MS * Math.sqrt(k / most), rec });
      });
    });
    const set = (open: boolean, dated: boolean): DotSet => ({
      color: open ? OPEN_SOURCE : PROPRIETARY,
      ring: !dated,
      dots: dots.filter((d) => isOpenSource(d.rec.tool_name) === open && Boolean(d.rec.year) === dated).sort((a, b) => a.at - b.at),
    });
    return { discs: layout.discs, dots, sets: [set(true, true), set(false, true), set(true, false), set(false, false)] };
  }, [tools, size, labels]);

  // Draw: the first time the dots appear one after another; after that (a resize) the finished field at once.
  useEffect(() => {
    const c = canvas.current;
    const g = glow.current;
    if (!c || !g || !size.w || !size.h || !dots.length) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    // Setting the size also clears the canvas.
    c.width = g.width = Math.round(size.w * dpr);
    c.height = g.height = Math.round(size.h * dpr);
    const ctx = c.getContext('2d')!;
    const from = sets.map(() => 0);
    // The soft light behind the dots is a blurred copy, made once when the field is complete.
    const finish = () => { g.getContext('2d')!.drawImage(c, 0, 0); setLit(true); };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      paintNew(ctx, sets, from, dpr, Infinity);
      finish();
      return;
    }
    // One clock for the whole life of the field, so a resize mid-way does not restart it.
    started.current ??= performance.now();
    const start = started.current;
    let raf = 0;
    const tick = (now: number) => {
      if (paintNew(ctx, sets, from, dpr, now - start)) finish();
      else raf = requestAnimationFrame(tick);
    };
    tick(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [sets, dots, size]);

  function dotNear(e: { clientX: number; clientY: number }): Dot | null {
    const rect = canvas.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: Dot | null = null;
    let bestD = 81;
    for (const d of dots) {
      const dd = (d.x - x) ** 2 + (d.y - y) ** 2;
      if (dd < bestD) { bestD = dd; best = d; }
    }
    return best;
  }
  const open = (d: Dot) => navigate(projectHref(d.rec.project_id));

  const at = hover?.dot;
  return (
    <div ref={box} className={`relative ${className}`}>
      <canvas ref={glow} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full blur-[9px] transition-opacity duration-1000 ${lit ? 'opacity-50' : 'opacity-0'}`} />
      <canvas ref={canvas} role="img" className={`absolute inset-0 h-full w-full ${at ? 'cursor-pointer' : ''}`}
        aria-label={`${catalogue.length.toLocaleString('en')} projects, one dot each, grouped by tool: ${discs.map((d) => `${d.name} ${d.n}`).join(', ')}`}
        onPointerMove={interactive ? (e) => { if (e.pointerType === 'mouse') { const d = dotNear(e); if (d !== (at ?? null)) setHover(d ? { dot: d, touch: false } : null); } } : undefined}
        onPointerLeave={interactive ? (e) => { if (e.pointerType === 'mouse') setHover(null); } : undefined}
        onClick={interactive ? (e) => {
          const d = dotNear(e);
          // A mouse click opens the project; a tap first shows which project it is.
          if (d && hover && !hover.touch) open(d);
          else setHover(d ? { dot: d, touch: true } : null);
        } : undefined} />
      {labels && discs.map((d) => (
        <Link key={d.name} href={`/tools/${slug(d.name)}`}
          className="absolute -translate-x-1/2 whitespace-nowrap text-[10px] leading-4 text-ink-200 hover:text-ink-50 sm:text-[11px]"
          style={{ left: d.x, top: d.y + d.r + LABEL_GAP }}>
          {d.name} <span className="tabular text-ink-400">{d.n.toLocaleString('en')}</span>
        </Link>
      ))}
      {at && (
        <>
          <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-ink-50" aria-hidden="true"
            style={{ left: at.x, top: at.y, width: 2 * at.r + 7, height: 2 * at.r + 7 }} />
          <div className={`absolute z-10 w-60 -translate-x-1/2 border border-ink-700 bg-ink-950/95 px-3 py-2 text-xs shadow-2xl ${hover.touch ? '' : 'pointer-events-none'} ${at.y < 110 ? 'translate-y-3' : '-translate-y-[calc(100%+12px)]'}`}
            style={{ left: Math.min(Math.max(at.x, 124), Math.max(124, size.w - 124)), top: at.y }}>
            <p className="line-clamp-2 text-ink-50">{at.rec.project_title || at.rec.source_title}</p>
            <p className="mt-1 text-ink-400">
              {at.rec.tool_name} · {at.rec.organizations[0]?.name ?? at.rec.institution_name} · <span title={at.rec.year_estimated ? ESTIMATED_YEAR : undefined}>{projectDate(at.rec)}</span>
            </p>
            {hover.touch && <button type="button" onClick={() => open(at)} className="mt-1.5 text-brand-300 underline decoration-brand-700 underline-offset-2">Open this project</button>}
          </div>
        </>
      )}
    </div>
  );
}
