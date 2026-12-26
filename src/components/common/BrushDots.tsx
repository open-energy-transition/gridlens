import { OPEN_SOURCE, PROPRIETARY } from '../../lib/colors';

const n = (v: number) => v.toFixed(1);
const MID = 11;
const CURL = 12;

/** A brushstroke that starts in a curl and sweeps to `len` px on the right. */
function stroke(len: number): string {
  // The curl: a spiral opening anticlockwise from its centre, so it leaves along the bottom, heading right.
  let d = '';
  let r = 0;
  for (let t = 0; t <= 3.5 * Math.PI + 0.01; t += Math.PI / 10) {
    r = 1.2 + 0.72 * t;
    d += `${d ? 'L' : 'M'}${n(CURL + r * Math.cos(-t))} ${n(MID + r * Math.sin(-t))}`;
  }
  return `${d}C${CURL + 13} ${n(MID + r + 0.4)} ${CURL + 20} ${MID + 1} ${n(len * 0.55)} ${MID + 2}S${n(len - 12)} ${MID + 4.5} ${len} ${MID + 0.5}`;
}

/** The dots the stroke trails off into: smaller and fainter one by one, alternating the two licence colours (OET Red =
 * open source, amber = proprietary), as the dividers on gridlens.org mix its two licence colours. */
function trail(from: number, count: number) {
  const dots: { x: number; y: number; r: number; fill: string; opacity: number }[] = [];
  let x = from, r = 3.8;
  for (let i = 0; i < count; i++) {
    x += r + 5;
    dots.push({ x, y: MID + (i % 2 ? 1.2 : -0.6), r, fill: i % 2 ? PROPRIETARY : OPEN_SOURCE, opacity: Math.min(1, 1.5 - (1.2 * i) / count) });
    x += r;
    r *= 0.88;
  }
  return { dots, end: x + 1 };
}

const SHAPES = [false, true].map((wide) => {
  const len = wide ? 170 : 76;
  return { d: stroke(len), ...trail(len, wide ? 14 : 6) };
});

/**
 * The divider under section headings (short) and between page sections (`wide`): a curled brushstroke
 * that trails off into a row of shrinking dots. Decoration only.
 */
export default function BrushDots({ wide = false, className = '' }: { wide?: boolean; className?: string }) {
  const { d, dots, end } = SHAPES[Number(wide)];
  return (
    <svg viewBox={`0 0 ${n(end)} 22`} width={n(end)} height={22} aria-hidden="true" className={`block max-w-full ${className}`}>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} stroke="#000" strokeWidth={2.8} opacity={0.35} transform="translate(0.5 1.2)" />
        <path d={d} stroke={OPEN_SOURCE} strokeWidth={2.6} />
        <path d={d} stroke="#fff" strokeWidth={0.7} opacity={0.22} transform="translate(-0.3 -0.8)" />
      </g>
      {dots.map((c) => <circle key={c.x} cx={n(c.x)} cy={n(c.y)} r={n(c.r)} fill={c.fill} opacity={c.opacity.toFixed(2)} />)}
    </svg>
  );
}