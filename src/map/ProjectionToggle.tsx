import { useProjection } from './projection'

/** Switches between the flat map and the globe. */
export function ProjectionToggle() {
  const projection = useProjection((s) => s.projection)
  const toggle = useProjection((s) => s.toggle)
  const globe = projection === 'globe'

  return (
    <button
      type="button"
      aria-label={globe ? 'Switch to the flat map' : 'Switch to the globe'}
      aria-pressed={globe}
      title={globe ? 'Flat map' : 'Globe'}
      onClick={toggle}
      className={`glass absolute right-3 bottom-12 z-10 grid size-10 place-items-center rounded-full border border-edge shadow-md transition hover:bg-hover ${globe ? 'text-brand' : 'text-ink'}`}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z" />
      </svg>
    </button>
  )
}
