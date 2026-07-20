/**
 * Compact save pill — sit bottom-right under the answer box.
 * Stays on "Saved" until the next edit begins.
 */
export function SaveStatus({
  status,
}: {
  status: 'idle' | 'saving' | 'saved' | 'error'
}) {
  if (status === 'idle') return null

  const styles =
    status === 'saving'
      ? 'bg-zinc-800 text-white'
      : status === 'error'
        ? 'bg-red-600 text-white'
        : 'bg-emerald-600 text-white'

  const label =
    status === 'saving'
      ? 'Saving…'
      : status === 'error'
        ? 'Failed'
        : 'Saved'

  return (
    <div className="flex justify-end mt-1.5" role="status" aria-live="polite">
      <span
        className={[
          'inline-flex items-center gap-1 rounded-full',
          'px-2 py-0.5 text-[11px] font-medium leading-none',
          'select-none',
          styles,
        ].join(' ')}
      >
        {status === 'saved' ? (
          <>
            <span aria-hidden className="text-[10px]">
              ✓
            </span>
            {label}
          </>
        ) : (
          label
        )}
      </span>
    </div>
  )
}