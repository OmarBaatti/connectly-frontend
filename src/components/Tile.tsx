/** A number with its label, in a small card. Put several inside a `<dl>`. */
export function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-edge bg-hover/60 px-3 py-2.5">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      {hint && <p className="text-[11px] text-ink-soft">{hint}</p>}
    </div>
  )
}
