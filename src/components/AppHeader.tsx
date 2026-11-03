import { Link } from 'react-router'
import { useSession } from '../auth/session'
import { useTheme } from '../theme/theme'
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
export function AppHeader() {
  const user = useSession((s) => s.user)
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'

  return (
    <header className="glass flex items-center gap-3 rounded-2xl px-4 py-2">
      <Link to="/" className="flex items-center gap-2.5" aria-label="Connectly home">
        <span aria-hidden className="size-6 rounded-full bg-gradient-to-br from-brand to-accent-strong shadow-[0_0_14px_var(--accent)]" />
        <span className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Connectly</span>
      </Link>
      <div className="ml-auto flex items-center gap-1.5">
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
