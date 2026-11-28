import { useEffect } from 'react';

/** The hidden answer to "Should I love open-source?": hearts rising over the whole screen for a few seconds. */
const COLORS = ['#ff4d8d', '#ff7aa8', '#ff9f43', '#f368e0', '#ff6b6b', '#feca57'];

/** Fixed pseudo-random layout (same every time, computed once): 70 hearts spread over the width. */
const HEARTS = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: 70 }, (_, i) => ({
    left: rnd() * 100, size: 16 + rnd() * 34, delay: rnd() * 2.2, duration: 3.2 + rnd() * 2.6,
    drift: (rnd() - 0.5) * 160, spin: (rnd() - 0.5) * 70, color: COLORS[i % COLORS.length],
  }));
})();

export default function LoveHearts({ onDone }: { onDone: () => void }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const hearts = reduced ? [] : HEARTS;

  useEffect(() => {
    const t = setTimeout(onDone, reduced ? 2500 : 6500);
    return () => clearTimeout(t);
  }, [onDone, reduced]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {hearts.map((h, i) => (
        <span key={i} className="love-heart absolute bottom-[-4rem]" style={{
          left: `${h.left}%`, fontSize: `${h.size}px`, color: h.color, animationDelay: `${h.delay}s`, animationDuration: `${h.duration}s`,
          ['--drift' as string]: `${h.drift}px`, ['--spin' as string]: `${h.spin}deg`,
        }}>♥</span>
      ))}
    </div>
  );
}
