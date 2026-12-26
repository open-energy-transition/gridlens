import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import type { CatalogueRecord } from '../../types';
import { dotAt, LABEL_GAP, packField, shrinkField, type FieldLayout } from '../../lib/field';
import { autoDots, dotRange, HERO_RANGE } from '../../lib/dots';
import { isOpenSource } from '../../lib/tools';
import { projectImpact, type Impact } from '../../lib/impact';
import { OPEN_SOURCE, PROPRIETARY } from '../../lib/colors';
import { ESTIMATED_YEAR, projectDate } from '../../lib/dates';
import { fieldGroups, type FieldStandIn } from '../../lib/summary';
import { projectHref, slug } from '../../lib/router';
import Link from './Link';
import { growEnded, growStarted } from '../../lib/heroGate';

/** The unit the field keeps while its dots fit at a pleasant size (the owner's pick); otherwise `autoDots` adapts it. */
export const PREFER_PER_DOT = 4;
/** Spiral step to dot spacing: a disc of dots k at step·√k has π·step² of area per dot, i.e. a √π·step square grid. */
const SPACING = Math.sqrt(Math.PI);

/** A project in the field: a catalogue record, or a stand-in from the inlined summary (before the index is in). */
type FieldItem = CatalogueRecord | FieldStandIn;
interface Dot { x: number; y: number; r: number; at: number; tool: string; recs: FieldItem[] }
/** Dots drawn in one colour and style, in the order they appear. */
interface DotSet { color: string; ring: boolean; dots: Dot[] }

/** Dot radius as a share of the spiral step: larger for projects closer to a real grid decision. */
const SIZE: Record<Impact, number> = { high: 0.66, medium: 0.5, low: 0.36 };
const RANK: Record<Impact, number> = { high: 2, medium: 1, low: 0 };
/** A dot's impact: the highest among its projects. */
const itemImpact = (r: FieldItem): Impact => ('impact' in r && typeof r.impact === 'string' ? r.impact : projectImpact(r as CatalogueRecord));
const impactOf = (recs: FieldItem[]): Impact => recs.map(itemImpact).reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'low' as Impact);
/** The field fills in once, from each disc's centre outwards. */
const GROW_MS = 2400;
/** How long one dot takes to grow in: with 1 dot = 4 projects there are fewer, larger dots, so each one grows over more
 * frames (34 at 60 fps) and about 30 are growing at once per disc, which keeps the build-up fluid. */
const FADE_MS = 560;
/** A frame later than this (a long task elsewhere) pauses the build-up instead of letting it jump ahead. */
const STALL_MS = 100;
/** Whether the 2D canvas can blur by itself (`ctx.filter`); else the glow keeps a CSS blur. */
const CANVAS_BLUR = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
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
 * The catalogue as a field of dots: one dot per N projects (a tool's projects oldest first, in chunks of N; N is 4
 * unless the box is too small or too large for dots of a pleasant size there, see `autoDots`),
 * gathered into a disc per tool (oldest projects at the centre, unknown years as rings on the rim), coloured by
 * licence and sized by the highest impact among its projects. Drawn on a canvas; the tool names are links.
 */
export default function DotField({ catalogue, className = '', interactive = true, labels = true, onUnit }: {
  /** The projects; summary stand-ins draw the same field before the index is in (then nothing is interactive). */
  catalogue: FieldItem[]; className?: string;
  /** Told what one dot stands for whenever it changes (for the caption). */
  onUnit?: (unit: number) => void;
  /** Hovering shows a dot's projects; clicking or tapping pins the list with links. */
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
  const pop = useRef<HTMLDivElement>(null);
  const hintId = useId();

  useEffect(() => {
    const el = box.current!;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  // Each tool's projects, oldest first; projects with an unknown year come last (the disc's rim).
  const tools = useMemo(() => fieldGroups<FieldItem>(catalogue), [catalogue]);

  const { discs, sets, dots, unit } = useMemo(() => {
    const small = size.w < 480;
    // One packing per unit tried; the unit is the one whose dots get a spacing inside the hero range.
    const packed = new Map<number, FieldLayout>();
    const pack = (per: number) => {
      if (!packed.has(per)) {
        packed.set(per, packField(
          [...tools].map(([name, list]) => ({ name, n: Math.ceil(list.length / per), labelW: labels ? (name.length + String(list.length).length + 1) * (small ? 5.6 : 6.2) + 8 : 0 })),
          size.w, size.h, small ? 5 : 8,
        ));
      }
      return packed.get(per)!;
    };
    const most = Math.max(1, ...[...tools.values()].map((l) => l.length));
    const fit = size.w && size.h
      ? autoDots(most, { kind: 'spacing', spacing: (per) => pack(per).step * SPACING }, dotRange(size.w, HERO_RANGE), PREFER_PER_DOT)
      : { unit: PREFER_PER_DOT, pitch: 0 };
    const PER_DOT = fit.unit;
    const layout = shrinkField(pack(PER_DOT), fit.pitch / SPACING);
    const biggest = Math.max(1, ...layout.discs.map((d) => d.n));
    const dots: Dot[] = [];
    layout.discs.forEach((d, di) => {
      const list = tools.get(d.name)!;
      for (let k = 0; k < d.n; k++) {
        const recs = list.slice(k * PER_DOT, (k + 1) * PER_DOT);
        const p = dotAt(k, layout.step, di * 1.7);
        dots.push({ x: d.x + p.x, y: d.y + p.y, r: Math.max(0.6, layout.step * SIZE[impactOf(recs)]), at: GROW_MS * Math.sqrt(k / biggest), tool: d.name, recs });
      }
    });
    const set = (open: boolean, dated: boolean): DotSet => ({
      color: open ? OPEN_SOURCE : PROPRIETARY,
      ring: !dated,
      // A ring when none of the dot's projects has a known year.
      dots: dots.filter((d) => isOpenSource(d.tool) === open && d.recs.some((r) => r.year) === dated).sort((a, b) => a.at - b.at),
    });
    return { discs: layout.discs, dots, unit: PER_DOT, sets: [set(true, true), set(false, true), set(true, false), set(false, false)] };
  }, [tools, size, labels]);

  useEffect(() => { onUnit?.(unit); }, [unit, onUnit]);

  // The dots' geometry and colours as one key: the summary stand-ins and the index give the same field (round 13),
  // so when the index replaces them the canvas is neither cleared nor redrawn and a running build-up just goes on.
  const geom = useMemo(() => sets.map((st) => {
    let h = 0;
    for (const d of st.dots) h = (h * 31 + Math.round(d.x * 8) * 7 + Math.round(d.y * 8) * 3 + Math.round(d.r * 64) + Math.round(d.at)) % 2147483647;
    return `${st.color}${st.ring ? 'o' : '.'}${st.dots.length}:${h}`;
  }).join('|'), [sets]);
  const setsNow = useRef(sets);
  // Declared before the draw effect, so it runs first.
  useEffect(() => { setsNow.current = sets; }, [sets]);

  // The build-up starts when the field comes into view (its top in the upper 80 % of the window): on phones the stats
  // put it just under the fold, and a build-up played there was over before anyone scrolled to it.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = box.current!;
    if (typeof IntersectionObserver === 'undefined') return;
    let first = true;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
      // Out of view at first: no build-up to keep smooth now, so the index need not wait (heroGate).
      else if (first) growEnded();
      first = false;
    }, { rootMargin: '0px 0px -20% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Draw: the first time the dots appear one after another; after that (a resize) the finished field at once.
  useEffect(() => {
    const c = canvas.current;
    const g = glow.current;
    const sets = setsNow.current;
    if (!c || !g || !seen || !size.w || !size.h || !sets.some((st) => st.dots.length)) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    // Setting the size also clears the canvas.
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const ctx = c.getContext('2d')!;
    const from = sets.map(() => 0);
    // The soft light behind the dots: a blurred copy made once when the field is complete. Blurred on the canvas
    // where it can be (a small 1x bitmap, once) instead of a CSS blur that the browser recomputes for a full-size
    // layer on every frame of the fade-in.
    const finish = () => {
      if (CANVAS_BLUR) {
        g.width = Math.round(size.w);
        g.height = Math.round(size.h);
        const gc = g.getContext('2d')!;
        gc.filter = 'blur(9px)';
        gc.drawImage(c, 0, 0, g.width, g.height);
      } else {
        g.width = c.width;
        g.height = c.height;
        g.getContext('2d')!.drawImage(c, 0, 0);
      }
      setLit(true);
      growEnded();
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      paintNew(ctx, sets, from, dpr, Infinity);
      finish();
      return;
    }
    // One clock for the whole life of the field, started on the first frame drawn, so a resize mid-way does not
    // restart it; a stalled frame moves the clock on by the stall, so the build-up pauses and resumes instead of
    // jumping ahead by hundreds of dots.
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (started.current === null) { started.current = now; growStarted(); }
      else if (last && now - last > STALL_MS) started.current += now - last - 1000 / 60;
      last = now;
      if (paintNew(ctx, setsNow.current, from, dpr, now - started.current)) finish();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [geom, size, seen]);

  function dotNear(e: { clientX: number; clientY: number }): Dot | null {
    const rect = canvas.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: Dot | null = null;
    let bestD = Infinity;
    for (const d of dots) {
      const dd = (d.x - x) ** 2 + (d.y - y) ** 2;
      if (dd < bestD && dd < Math.max(81, (d.r + 4) ** 2)) { bestD = dd; best = d; }
    }
    return best;
  }

  // A dot from before a resize (another unit or layout) no longer exists.
  const at = hover && dots.includes(hover.dot) ? hover.dot : undefined;
  const pinned = !!hover?.touch;

  // A pinned list closes on Escape, on a tap or click anywhere outside it (the canvas handles its own clicks), and
  // when the page scrolls; Escape and the close button give the focus back to the field.
  useEffect(() => {
    if (!pinned) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && t !== canvas.current) setHover(null);
    };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setHover(null); canvas.current?.focus({ preventScroll: true }); } };
    const scrolled = () => setHover(null);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', esc);
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', scrolled);
    };
  }, [pinned]);

  // Keyboard: the field is one tab stop; left/right step through the dots of a disc, up/down move to the previous or
  // next disc, Enter or Space pins the list (focus moves to its first link), Escape closes it.
  function onKey(e: KeyboardEvent<HTMLCanvasElement>) {
    if (!dots.length) return;
    const names = discs.map((d) => d.name);
    const inDisc = (name: string) => dots.filter((d) => d.tool === name);
    const tool = at?.tool;
    let next: Dot | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const list = inDisc(tool ?? names[0]);
      const k = at ? list.indexOf(at) : -1;
      next = list[Math.min(list.length - 1, Math.max(0, k + (e.key === 'ArrowRight' ? 1 : -1)))];
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const n = tool ? names.indexOf(tool) : -1;
      next = inDisc(names[Math.min(names.length - 1, Math.max(0, n + (e.key === 'ArrowDown' ? 1 : -1)))])[0];
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const d = at ?? dots[0];
      if (pinned && at === d) { setHover({ dot: d, touch: false }); return; }
      setHover({ dot: d, touch: true });
      setTimeout(() => pop.current?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true }));
      return;
    } else if (e.key === 'Escape' && at) {
      setHover(null);
      return;
    } else return;
    e.preventDefault();
    if (next) setHover({ dot: next, touch: false });
  }
  const close = () => { setHover(null); canvas.current?.focus({ preventScroll: true }); };
  return (
    <div ref={box} className={`relative ${className}`}>
      <canvas ref={glow} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${CANVAS_BLUR ? '' : 'blur-[9px]'} transition-opacity duration-1000 ${lit ? 'opacity-40' : 'opacity-0'}`} />
      {/* Interactive: an application with its own keys (described by the hint), not a still image. */}
      {interactive && <span id={hintId} className="sr-only">Arrow keys move between the dots, Enter lists the projects of a dot, Escape closes the list.</span>}
      <canvas ref={canvas} role={interactive ? 'application' : 'img'} aria-roledescription={interactive ? 'dot field' : undefined}
        aria-describedby={interactive ? hintId : undefined} tabIndex={interactive ? 0 : -1} onKeyDown={interactive ? onKey : undefined}
        onBlur={(e) => { if (!pinned && !pop.current?.contains(e.relatedTarget as Node)) setHover(null); }}
        className={`absolute inset-0 h-full w-full rounded-lg ${at ? 'cursor-pointer' : ''}`}
        aria-label={`${catalogue.length.toLocaleString('en')} projects, one dot per ${unit === 1 ? 'project' : `${unit} projects`}, grouped by tool: ${discs.map((d) => `${d.name} ${tools.get(d.name)!.length}`).join(', ')}`}
        onPointerMove={interactive ? (e) => { if (e.pointerType === 'mouse' && !hover?.touch) { const d = dotNear(e); if (d !== (at ?? null)) setHover(d ? { dot: d, touch: false } : null); } } : undefined}
        onPointerLeave={interactive ? (e) => { if (e.pointerType === 'mouse' && !hover?.touch) setHover(null); } : undefined}
        onClick={interactive ? (e) => {
          const d = dotNear(e);
          // A click or tap pins the dot's list of projects, with a link to each; clicking it again unpins it.
          setHover(d && !(hover?.touch && hover.dot === d) ? { dot: d, touch: true } : null);
        } : undefined} />
      {labels && size.w > 0 && discs.map((d) => (
        <Link key={d.name} href={`/tools/${slug(d.name)}`}
          className="absolute -translate-x-1/2 whitespace-nowrap py-1 text-[11px] leading-4 text-ink-200 hover:text-ink-50"
          style={{ left: d.x, top: d.y + d.r + LABEL_GAP - 4 }}>
          {d.name} <span className="tabular text-ink-400">{tools.get(d.name)!.length.toLocaleString('en')}</span>
        </Link>
      ))}
      {at && (
        <>
          <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-ink-50" aria-hidden="true"
            style={{ left: at.x, top: at.y, width: 2 * at.r + 7, height: 2 * at.r + 7 }} />
          <div ref={pop} role={pinned ? 'dialog' : 'tooltip'} aria-label={`${at.tool}: ${at.recs.length} ${at.recs.length === 1 ? 'project' : 'projects'}`}
            className={`popover absolute z-10 w-72 -translate-x-1/2 bg-ink-950 px-3 py-2 text-xs ${pinned ? '' : 'pointer-events-none'} ${at.y < 300 ? 'translate-y-3' : '-translate-y-[calc(100%+12px)]'}`}
            style={{ left: Math.min(Math.max(at.x, 148), Math.max(148, size.w - 148)), top: at.y + (at.y < 300 ? at.r : -at.r) }}>
            <p className="flex items-center gap-2 text-ink-400">
              <span>{at.tool}</span>
              <span className="ml-auto tabular">{at.recs.length} {at.recs.length === 1 ? 'project' : 'projects'}</span>
              {/* 44 px on touch screens, smaller with a mouse. */}
              {pinned && (
                <button type="button" onClick={close} aria-label="Close"
                  className="-my-1 -mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-ink-800 hover:text-ink-50 [@media(pointer:coarse)]:-my-2 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11">
                  <X size={16} />
                </button>
              )}
            </p>
            <ul className="mt-1 max-h-[min(24rem,55vh)] divide-y divide-ink-800 overflow-y-auto overscroll-contain">
              {(at.recs as CatalogueRecord[]).map((rec) => (
                <li key={rec.project_id} className="py-1.5">
                  {pinned ? (
                    <Link href={projectHref(rec.project_id)} className="line-clamp-2 text-ink-50 underline decoration-ink-600 underline-offset-2 hover:decoration-brand-500">
                      {rec.project_title || rec.source_title}
                    </Link>
                  ) : <p className="line-clamp-2 text-ink-50">{rec.project_title || rec.source_title}</p>}
                  <p className="mt-0.5 text-ink-400">{rec.organizations[0]?.name ?? rec.institution_name} · <span title={rec.year_estimated ? ESTIMATED_YEAR : undefined}>{projectDate(rec)}</span></p>
                </li>
              ))}
            </ul>
            {!pinned && <p className="mt-1 text-ink-500">Click the dot to open a project.</p>}
          </div>
        </>
      )}
    </div>
  );
}