import { Navigate, Outlet, Route, Routes } from 'react-router'
import { useSession } from './auth/session'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { RegisterPage } from './pages/RegisterPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { StaffPage } from './staff/StaffPage'

/** Pages that need a session send everyone else to the login page. */
function RequireSession() {
  const token = useSession((s) => s.token)
  return token ? <Outlet /> : <Navigate to="/login" replace />
}

/** Login and register are for visitors; a logged-in user goes straight to the map. */
function VisitorsOnly() {
  const token = useSession((s) => s.token)
  return token ? <Navigate to="/" replace /> : <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route element={<VisitorsOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireSession />}>
        <Route path="/" element={<MapPage />} />
        <Route path="/settings" element={<Navigate to="/settings/profile" replace />} />
        <Route path="/settings/:tab" element={<SettingsPage />} />
        <Route path="/moderation" element={<Navigate to="/moderation/reports" replace />} />
        <Route path="/moderation/:tab" element={<StaffPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
