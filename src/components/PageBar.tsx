import { Link } from 'react-router'

/** The row above a full page (settings, moderation): a way back to the map and a close button that does the same. */
export function PageBar({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3">
      <Link to="/" className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm text-ink-soft transition hover:bg-hover hover:text-ink">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 5l-7 7 7 7" />
        </svg>
        Back to the map
      </Link>
      <span className="flex-1 text-sm font-medium text-ink-soft">{title}</span>
      <Link to="/" aria-label="Close and go back to the map" className="grid size-9 place-items-center rounded-full text-ink-soft transition hover:bg-hover hover:text-ink">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </Link>
    </div>
  )
}
