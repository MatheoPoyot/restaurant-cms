/** "● Ouvert · jusqu'à 14:30": the dot is decorative, the words carry the meaning. */
export function OpenStatus({ status, className = '' }: { status: { open: boolean; label: string; detail?: string }; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 ${className}`}>
      <span
        aria-hidden
        className={`size-2.5 shrink-0 rounded-full ${status.open ? 'bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.25)]' : 'bg-current opacity-50'}`}
      />
      <span>
        <span className="font-semibold">{status.label}</span>
        {status.detail ? <span className="opacity-85"> · {status.detail}</span> : null}
      </span>
    </p>
  )
}
