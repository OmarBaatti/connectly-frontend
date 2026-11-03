import { useZoneStore } from './zoneStore'

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick?: () => void }) {
  const style = `rounded-full px-3 py-1 text-sm transition ${active ? 'bg-brand/25 font-medium text-ink' : 'text-ink-soft hover:bg-white/10 hover:text-ink'}`
  return onClick ? (
    <button type="button" onClick={onClick} aria-current={active ? 'true' : undefined} className={style}>
      {label}
    </button>
  ) : (
    <span aria-current={active ? 'true' : undefined} className={style}>
      {label}
    </span>
  )
}

const Divider = () => (
  <span aria-hidden className="text-ink-soft/60">
    ›
  </span>
)

/** Where you are: Global, then the country, then the region. Each step can be clicked to go back to it. */
export function ZoneBreadcrumb() {
  const selection = useZoneStore((s) => s.selection)
  const select = useZoneStore((s) => s.select)
  const country = selection.level === 'country' || selection.level === 'region' ? selection.country : null

  return (
    <nav aria-label="Chat location" className="glass pointer-events-auto flex w-fit items-center gap-1 rounded-full p-1">
      <Chip label="Global" active={selection.level === 'global'} onClick={() => select({ level: 'global' })} />
      {selection.level === 'subject' && (
        <>
          <Divider />
          <Chip label={selection.subject.name} active />
        </>
      )}
      {country && (
        <>
          <Divider />
          <Chip
            label={country.name}
            active={selection.level === 'country'}
            onClick={() => select({ level: 'country', country })}
          />
        </>
      )}
      {selection.level === 'region' && (
        <>
          <Divider />
          <Chip label={selection.region.name} active />
        </>
      )}
      {selection.level === 'none' && <span className="px-3 py-1 text-sm text-ink-soft">Click a country to open its chat</span>}
    </nav>
  )
}
