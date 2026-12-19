/** Switch for a few mutually exclusive options: one dot per option, filled for the chosen one. */
export default function Segmented({ value, options, onChange, label }: {
  value: string; options: { id: string; label: string }[]; onChange: (v: string) => void; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 items-center gap-x-3.5 text-xs">
      <span className="text-ink-500" aria-hidden="true">{label}</span>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`flex h-full items-center gap-1.5 font-medium transition-colors ${value === o.id ? 'text-ink-50' : 'text-ink-400 hover:text-ink-100'}`}
        >
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${value === o.id ? 'bg-ink-50' : 'shadow-[inset_0_0_0_1.5px_var(--color-ink-500)]'}`} />
          {o.label}
        </button>
      ))}
    </div>
  );
}
