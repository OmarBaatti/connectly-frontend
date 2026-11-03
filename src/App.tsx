import { Navigate, Outlet, Route, Routes } from 'react-router'
import { useSession } from './auth/session'
import { useLive } from './live/useLive'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { RegisterPage } from './pages/RegisterPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { StaffPage } from './staff/StaffPage'

/** Pages that need a session send everyone else to the login page. */
function RequireSession() {
  const token = useSession((s) => s.token)
  return token ? (
    <>
      <LiveConnection />
      <Outlet />
    </>
  ) : (
    <Navigate to="/login" replace />
  )
}

/** Keeps the live connection open while someone is logged in; draws nothing. */
function LiveConnection() {
  useLive()
  return null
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
