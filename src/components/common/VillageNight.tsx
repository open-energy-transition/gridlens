import { memo, useEffect, useRef, useState } from 'react';
import { buildVillage, SCENE, type Layer, type Village } from '../../lib/village';

const { w: W, h: H } = SCENE;
const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

/** One painted layer: filled shapes, then brushstrokes; `ridge` adds the thin light line thick paint has along its edge. */
function Paint({ layer, x = 0, y = 0, ridge = false }: { layer: Layer; x?: number; y?: number; ridge?: boolean }) {
  return (
    <g transform={x || y ? `translate(${x} ${y})` : undefined}>
      {layer.fills.map((fl, i) => <path key={i} d={fl.d} fill={fl.color} />)}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {layer.strokes.map((s, i) => <path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} opacity={s.opacity} />)}
        {ridge && <path d={layer.strokes.map((s) => s.d).join('')} stroke="#fff" strokeWidth={1.1} opacity={0.14} transform="translate(-0.9 -1.2)" />}
      </g>
    </g>
  );
}

/** The scene itself. Everything still is one image; each star and each glowing window is its own small layer, so their motion costs no repainting. */
const Scene = memo(function Scene({ s }: { s: Village }) {
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
        <Paint layer={s.sky} />
        {s.moon.map((fl, i) => <path key={i} d={fl.d} fill={fl.color} />)}
        <Paint layer={s.far} ridge />
        <Paint layer={s.mound} ridge />
        <path d={s.moundDots.d} fill={s.moundDots.color} />
        <Paint layer={s.village} />
        {s.windows.filter((win) => !win.glow).map((win, i) => <rect key={i} x={win.x} y={win.y} width={win.w} height={win.h} rx={0.6} fill={win.color} />)}
        <Paint layer={s.mid} />
        {s.trees.map((t) => <Paint key={t.x} layer={t.layer} x={t.x} y={t.y} />)}
        <Paint layer={s.near} />
      </svg>
      {s.stars.map((st, i) => (
        <svg key={i} viewBox={`${-st.r} ${-st.r} ${2 * st.r} ${2 * st.r}`} className="village-star absolute overflow-visible"
          style={{ left: pct((st.x - st.r) / W), top: pct((st.y - st.r) / H), width: pct((2 * st.r) / W), height: pct((2 * st.r) / H), animationDuration: `${5 + (i % 4) * 1.4}s`, animationDelay: `${-i * 1.3}s` }}>
          {st.dots.map((d, k) => <circle key={k} cx={d.x} cy={d.y} r={d.r} fill={d.color} />)}
        </svg>
      ))}
      {s.windows.filter((win) => win.glow).map((win, i) => (
        // A glowing window: the light, and a ring of small dots around it.
        <svg key={i} viewBox={`0 0 ${win.w} ${win.h}`} className="village-glow absolute overflow-visible"
          style={{ left: pct(win.x / W), top: pct(win.y / H), width: pct(win.w / W), height: pct(win.h / H), animationDelay: `${-win.glow}s` }}>
          <rect width={win.w} height={win.h} rx={0.6} fill={win.color} />
          {[0, 1, 2, 3, 4, 5, 6].map((k) => {
            const a = (k / 7) * Math.PI * 2 + win.glow;
            return <circle key={k} cx={win.w / 2 + win.w * 1.7 * Math.cos(a)} cy={win.h / 2 + win.w * 1.7 * Math.sin(a)} r={win.w * (0.16 + 0.05 * (k % 3))} fill={win.color} opacity={0.6} />;
          })}
        </svg>
      ))}
    </>
  );
});

/**
 * The closing picture of every page: a village at night. It is built when the reader comes near the end of the page
 * and fades in; its stars breathe and some windows glow while it is on screen and the tab is visible, and stand
 * still for readers who ask for less motion (index.css). Phones see the middle of it. Decoration only. The page is
 * already the band's night, so the band simply continues it after a small gap.
 */
export default function VillageNight() {
  const box = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Village | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let seen = false;
    const wake = () => { el.dataset.state = calm.matches ? 'still' : seen && !document.hidden ? 'moving' : 'asleep'; };
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      setScene(buildVillage());
    }, { rootMargin: '1500px 0px' });
    const sight = new IntersectionObserver((entries) => { seen = entries.some((e) => e.isIntersecting); wake(); });
    near.observe(el);
    sight.observe(el);
    document.addEventListener('visibilitychange', wake);
    calm.addEventListener('change', wake);
    wake();
    return () => {
      near.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', wake);
      calm.removeEventListener('change', wake);
    };
  }, []);

  return (
    <div>
      <div aria-hidden="true" className="h-2 sm:h-4" />
      {/* The band is full-bleed night; the picture inside keeps its 2400 px cap and starts at the band's top edge. */}
      <div className="bg-[#141414]">
        <div ref={box} aria-hidden="true"
          className="pointer-events-none relative mx-auto aspect-[76/36] max-w-[2400px] select-none overflow-hidden sm:aspect-[160/36]">
          {/* Phones: the part from x 500 to 1260, full height (the band's edge is crisp now, so the sky above the moon stays). */}
          <div className={`absolute left-[-65.789%] top-0 h-full w-[210.526%] transition-opacity duration-1000 motion-reduce:transition-none sm:left-0 sm:top-0 sm:h-full sm:w-full ${scene ? 'opacity-100' : 'opacity-0'}`}>
            {scene && <Scene s={scene} />}
          </div>
        </div>
      </div>
    </div>
  );
}