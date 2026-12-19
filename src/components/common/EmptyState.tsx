interface EmptyStateProps {
  title?: string;
  message?: string;
}

export default function EmptyState({
  title = 'Nothing matches these filters',
  message = 'Remove a filter to widen the selection.',
}: EmptyStateProps) {
  return (
    <div className="px-6 py-12 text-center">
      <span className="mx-auto mb-4 block h-3 w-3 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-ink-500)]" aria-hidden="true" />
      <p className="text-sm text-ink-300">{title}</p>
      <p className="mt-1 text-sm text-ink-400">{message}</p>
    </div>
  );
}
