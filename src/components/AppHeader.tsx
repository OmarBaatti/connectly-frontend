import { Link } from 'react-router'
import { useSession } from '../auth/session'
import { useTheme } from '../theme/theme'
import { usePeopleUi } from '../people/peopleUi'
import { useZoneStore } from '../zones/zoneStore'
import { Avatar } from './Avatar'

function ThemeIcon({ dark }: { dark: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {dark ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      ) : (
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      )}
    </svg>
  )
}

/** The bar across the top: where you are on the left, theme and account on the right. */
export function AppHeader({ onMap = false }: { onMap?: boolean }) {
  const user = useSession((s) => s.user)
  const inGlobal = useZoneStore((s) => s.selection.level === 'global')
  const select = useZoneStore((s) => s.select)
  const peopleOpen = usePeopleUi((s) => s.open)
  const togglePeople = usePeopleUi((s) => s.toggle)
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'

  return (
    <header className="glass flex items-center gap-3 rounded-2xl px-4 py-2">
      <Link to="/" className="flex items-center gap-2.5" aria-label="Connectly home">
        <span aria-hidden className="size-6 rounded-full bg-gradient-to-br from-brand to-accent-strong shadow-[0_0_14px_var(--accent)]" />
        <span className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Connectly</span>
      </Link>
      <div className="ml-auto flex items-center gap-1.5">
        {onMap && (
          <button
            type="button"
            aria-pressed={peopleOpen}
            onClick={togglePeople}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${peopleOpen ? 'bg-brand/25 font-medium text-ink' : 'text-ink-soft hover:bg-white/10 hover:text-ink'}`}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <circle cx="9" cy="8" r="3.5" />
              <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 5a3.5 3.5 0 010 6.5M18 14.5c2 .6 3.2 2.4 3.5 5" />
            </svg>
            <span className="hidden sm:inline">People</span>
          </button>
        )}
        {onMap && (
          <button
            type="button"
            aria-pressed={inGlobal}
            onClick={() => select({ level: 'global' })}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${inGlobal ? 'bg-brand/25 font-medium text-ink' : 'text-ink-soft hover:bg-white/10 hover:text-ink'}`}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
            </svg>
            <span className="hidden sm:inline">Global chat</span>
          </button>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={dark ? 'Switch to the light theme' : 'Switch to the dark theme'}
          className="grid size-9 place-items-center rounded-full text-ink-soft transition hover:bg-white/10 hover:text-ink"
        >
          <ThemeIcon dark={dark} />
        </button>
        <Link
          to="/settings"
          aria-label="Settings and profile"
          className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm text-ink-soft transition hover:bg-white/10 hover:text-ink"
        >
          <Avatar user={user} size={30} />
          <span className="hidden sm:inline">{user?.username}</span>
        </Link>
      </div>
    </header>
  )
}
