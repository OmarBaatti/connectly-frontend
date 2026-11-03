import type { ReactNode } from 'react'
import { NavLink, Navigate, useParams } from 'react-router'
import { useSession } from '../../auth/session'
import { AppHeader } from '../../components/AppHeader'
import { PageBar } from '../../components/PageBar'
import { AboutTab } from './AboutTab'
import { AccountTab } from './AccountTab'
import { AppearanceTab } from './AppearanceTab'
import { InterestsTab } from './InterestsTab'
import { LocationTab } from './LocationTab'
import { ProfileTab } from './ProfileTab'
import { SecurityTab } from './SecurityTab'
import { SubjectsTab } from './SubjectsTab'

interface Tab {
  id: string
  label: string
  title: string
  element: ReactNode
  adminOnly?: boolean
}

const TABS: Tab[] = [
  { id: 'profile', label: 'Profile', title: 'Your profile', element: <ProfileTab /> },
  { id: 'interests', label: 'Interests', title: 'Your interests', element: <InterestsTab /> },
  { id: 'location', label: 'Location', title: 'Location and privacy', element: <LocationTab /> },
  { id: 'security', label: 'Security', title: 'Password and sessions', element: <SecurityTab /> },
  { id: 'appearance', label: 'Appearance', title: 'How Connectly looks', element: <AppearanceTab /> },
  { id: 'account', label: 'Account', title: 'Your account', element: <AccountTab /> },
  { id: 'subjects', label: 'Subjects', title: 'Subjects and their icons', element: <SubjectsTab />, adminOnly: true },
  { id: 'about', label: 'About', title: 'About Connectly', element: <AboutTab /> },
]

export function SettingsPage() {
  const { tab } = useParams()
  const isAdmin = useSession((s) => s.user?.role === 'ADMIN')
  // Tabs meant for admins are not shown to anyone else, and opening their address sends you to the profile.
  const tabs = TABS.filter((t) => !t.adminOnly || isAdmin)
  const current = tabs.find((t) => t.id === tab)
  if (!current) return <Navigate to="/settings/profile" replace />

  return (
    <div className="min-h-full bg-page">
      <AppHeader />
      <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-6">
        <PageBar title="Settings" />
        <div className="flex flex-col gap-4 md:flex-row">
          <nav aria-label="Settings sections" className="flex shrink-0 gap-1 border border-line bg-surface overflow-x-auto rounded-2xl p-2 md:w-52 md:flex-col">
            {tabs.map((t) => (
              <NavLink
                key={t.id}
                to={`/settings/${t.id}`}
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm whitespace-nowrap transition ${
                    isActive ? 'bg-brand/20 font-medium text-ink' : 'text-ink-soft hover:bg-hover hover:text-ink'
                  }`
                }
              >
                {t.label}
              </NavLink>
            ))}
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
