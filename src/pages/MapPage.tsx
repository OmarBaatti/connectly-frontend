import { useNavigate } from 'react-router'
import { logout } from '../auth/authApi'
import { useSession } from '../auth/session'
import { MapView } from '../map/MapView'
import { useTheme } from '../theme/theme'

/** The home screen: a full-bleed map with glass panels floating above it. */
export function MapPage() {
  const navigate = useNavigate()
  const user = useSession((s) => s.user)
  const { theme, toggle } = useTheme()

  return (
    <div className="relative h-full overflow-hidden">
      <MapView theme={theme} />

      <header className="glass pointer-events-auto absolute top-4 left-4 right-4 z-10 flex items-center gap-3 rounded-2xl px-4 py-2.5">
        <span className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Connectly</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggle}
            className="rounded-lg px-3 py-1.5 text-sm text-ink-soft hover:bg-white/10 hover:text-ink"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <span className="hidden text-sm text-ink-soft sm:inline">{user?.username}</span>
          <button
            type="button"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
            className="rounded-lg px-3 py-1.5 text-sm text-ink-soft hover:bg-white/10 hover:text-ink"
          >
            Log out
          </button>
        </div>
      </header>
    </div>
  )
}
