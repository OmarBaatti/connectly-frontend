import { useNavigate } from 'react-router'
import { logout } from '../../auth/authApi'
import { useSession } from '../../auth/session'
import { Button } from '../../components/Button'
import { DataSection } from './DataSection'

export function AccountTab() {
  const navigate = useNavigate()
  const user = useSession((s) => s.user)

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
        <dt className="text-ink-soft">Signed in as</dt>
        <dd>{user?.email}</dd>
        <dt className="text-ink-soft">Role</dt>
        <dd className="capitalize">{user?.role?.toLowerCase()}</dd>
        <dt className="text-ink-soft">Member since</dt>
        <dd>{user?.registeredAt ? new Date(user.registeredAt).toLocaleDateString('en', { dateStyle: 'long' }) : ''}</dd>
      </dl>
      <Button
        variant="ghost"
        className="self-start"
        onClick={async () => {
          await logout()
          navigate('/login', { replace: true })
        }}
      >
        Log out
      </Button>
      <DataSection />
    </div>
  )
}
