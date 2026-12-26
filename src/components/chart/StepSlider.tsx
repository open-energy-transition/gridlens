import { useLayoutEffect, useRef } from 'react';
import { holdCardsAbove, keepInView } from '../../lib/holdScroll';

/**
 * A slider over a few fixed steps ("Last 5 years", "Last 12 months"): the same look in every section.
 * Fixed width, so the track never moves under the pointer while a neighbouring control changes size.
 * The years are shared by every chart, so a step re-draws the cards above this one too; while dragging, those
 * cards keep at least their height and any remaining shift is scrolled back, so the slider stays under the finger
 * (phones without scroll anchoring, such as Safari, would otherwise carry it away).
 */
export default function StepSlider<T extends string | number>({ steps, value, onChange, label, prefix = 'Last' }: {
  steps: T[];
  value: T;
  onChange: (v: T) => void;
  /** Text for a step, e.g. "5 years". */
  label: (v: T) => string;
  prefix?: string;
}) {
  const i = Math.max(0, steps.indexOf(value));
  const input = useRef<HTMLInputElement>(null);
  /** The slider's distance from the top of the window just before the last change. */
  const before = useRef<number | null>(null);
  useLayoutEffect(() => {
    const top = before.current;
    before.current = null;
    if (top !== null && input.current) keepInView(input.current, top);
  }, [value]);
  return (
    <label className="flex shrink-0 items-center gap-3 text-xs text-ink-400">
      <span className="w-8 shrink-0">{prefix}</span>
      <input
        ref={input}
        type="range" min={0} max={steps.length - 1} step={1} value={i}
        onPointerDown={(e) => holdCardsAbove(e.currentTarget)}
        onChange={(e) => {
          before.current = e.currentTarget.getBoundingClientRect().top;
          onChange(steps[Number(e.target.value)]);
        }}
        aria-valuetext={label(value)}
        className="h-6 w-36 sm:w-44"
      />
      <span className="tabular w-20 shrink-0 text-sm text-ink-100">{label(value)}</span>
    </label>
  );
}
