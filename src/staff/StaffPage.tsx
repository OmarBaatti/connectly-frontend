import type { ReactNode } from 'react'
import { NavLink, Navigate, useParams } from 'react-router'
import { useSession } from '../auth/session'
import { AppHeader } from '../components/AppHeader'
import { OverviewTab } from './OverviewTab'
import { ReportsTab } from './ReportsTab'
import { SanctionsTab } from './SanctionsTab'
import { UsersTab } from './UsersTab'
import { isStaff } from './types'
import { useModOverview } from './useStaff'

interface Tab {
  id: string
  label: string
  title: string
  element: ReactNode
}

const TABS: Tab[] = [
  { id: 'reports', label: 'Reports', title: 'Reported messages', element: <ReportsTab /> },
  { id: 'users', label: 'People', title: 'People', element: <UsersTab /> },
  { id: 'sanctions', label: 'Mutes and bans', title: 'Mutes and bans', element: <SanctionsTab /> },
  { id: 'overview', label: 'Overview', title: 'Overview', element: <OverviewTab /> },
]

/** The console for moderators and admins. Anyone else is sent back to the map. */
export function StaffPage() {
  const { tab } = useParams()
  const role = useSession((s) => s.user?.role)
  const staff = isStaff(role)
  const open = useModOverview(staff).data?.openReports ?? 0
  if (!staff) return <Navigate to="/" replace />
  const current = TABS.find((t) => t.id === tab)
  if (!current) return <Navigate to="/moderation/reports" replace />

  return (
    <div className="relative min-h-full overflow-hidden px-4 pt-4 pb-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[34rem] w-[48rem] -translate-x-1/2 rounded-full bg-brand/20 blur-3xl" />
      <div className="relative mx-auto flex max-w-5xl flex-col gap-4">
        <AppHeader />
        <div className="flex flex-col gap-4 md:flex-row">
          <nav aria-label="Moderation sections" className="glass flex shrink-0 gap-1 overflow-x-auto rounded-2xl p-2 md:w-52 md:flex-col">
            {TABS.map((t) => (
              <NavLink
                key={t.id}
                to={`/moderation/${t.id}`}
                className={({ isActive }) => `flex items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-sm whitespace-nowrap transition ${isActive ? 'bg-brand/20 font-medium text-ink' : 'text-ink-soft hover:bg-white/10 hover:text-ink'}`}
              >
                {t.label}
                {t.id === 'reports' && open > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] font-semibold text-brand-ink">{open}</span>}
              </NavLink>
            ))}
            {role === 'ADMIN' && (
              <NavLink to="/settings/subjects" className="rounded-xl px-3.5 py-2 text-sm whitespace-nowrap text-ink-soft transition hover:bg-white/10 hover:text-ink">
                Subjects →
              </NavLink>
            )}
          </nav>
          <main className="glass-strong min-w-0 flex-1 rounded-3xl p-6 md:p-8">
            <h1 className="mb-6 text-xl font-semibold">{current.title}</h1>
            {current.element}
          </main>
        </div>
      </div>
    </div>
  )
}
