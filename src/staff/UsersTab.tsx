import { useState } from 'react'
import { describeError } from '../api/errors'
import { useSession } from '../auth/session'
import { formatFull } from '../chat/format'
import { useDebounced } from '../people/usePeople'
import { Pager } from './Pager'
import { SanctionControls } from './SanctionControls'
import type { Role, StaffUser } from './types'
import { useChangeRole, useStaffUsers, type UserFilters } from './useStaff'

const ROLES: Role[] = ['USER', 'MODERATOR', 'ADMIN']

const select = 'rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none'

/** Admins only: the role of one person, changed with an explicit confirmation. */
function RoleControl({ user }: { user: StaffUser }) {
  const [role, setRole] = useState<Role>(user.role)
  const change = useChangeRole()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-ink-soft">
        Role
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={`${select} !py-1 !text-xs`} aria-label={`Role of ${user.username}`}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.toLowerCase()}
            </option>
          ))}
        </select>
      </label>
      {role !== user.role && (
        <button
          type="button"
          disabled={change.isPending}
          onClick={() => change.mutate({ userId: user.id, role })}
          className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-ink transition hover:brightness-110 disabled:opacity-60"
        >
          Change role
        </button>
      )}
      {change.isError && (
        <p role="alert" className="w-full text-xs text-danger">
          {describeError(change.error)}
        </p>
      )}
    </div>
  )
}

function UserRow({ user, isAdmin, isMe }: { user: StaffUser; isAdmin: boolean; isMe: boolean }) {
  // The server only reports a mute that is still running.
  const muted = user.mutedUntil !== undefined
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-edge bg-white/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{user.username}</span>
        {isMe && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-ink-soft">you</span>}
        {user.role !== 'USER' && <span className="rounded-full bg-brand/20 px-2 py-0.5 text-[11px] text-brand capitalize">{user.role.toLowerCase()}</span>}
        {user.banned && <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[11px] text-danger">banned</span>}
        {muted && <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[11px] text-danger">muted until {formatFull(user.mutedUntil!)}</span>}
        {user.openReports > 0 && (
          <span className="rounded-full bg-danger/15 px-2 py-0.5 text-[11px] text-danger">
            {user.openReports} open {user.openReports === 1 ? 'report' : 'reports'}
          </span>
        )}
        <span className="ml-auto text-xs text-ink-soft">Joined {new Date(user.registeredAt).toLocaleDateString('en', { dateStyle: 'medium' })}</span>
      </div>
      {!isMe && (
        <div className="flex flex-col gap-3">
          <SanctionControls userId={user.id} username={user.username} status={{ banned: user.banned, mutedUntil: user.mutedUntil }} />
          {isAdmin && <RoleControl user={user} />}
        </div>
      )}
    </li>
  )
}

/** Find people by name or state and act on them. Moderators see no email or real name, only what moderation needs. */
export function UsersTab() {
  const me = useSession((s) => s.user)
  const isAdmin = me?.role === 'ADMIN'
  const [text, setText] = useState('')
  const [role, setRole] = useState<Role | ''>('')
  const [state, setState] = useState<'' | 'banned' | 'reported'>('')
  const [sort, setSort] = useState<UserFilters['sort']>('USERNAME')
  const [page, setPage] = useState(0)
  const q = useDebounced(text.trim(), 300)

  const users = useStaffUsers({ q, role: role || undefined, banned: state === 'banned' ? true : undefined, reported: state === 'reported' ? true : undefined, sort }, page)
  const reset = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(0)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <input type="search" aria-label="Search people" placeholder="Search by username" value={text} maxLength={50} onChange={(e) => reset(setText)(e.target.value)} className={`${select} min-w-48 flex-1`} />
        <select aria-label="Role" value={role} onChange={(e) => reset(setRole)(e.target.value as Role | '')} className={select}>
          <option value="">Any role</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.toLowerCase()}
            </option>
          ))}
        </select>
        <select aria-label="Status" value={state} onChange={(e) => reset(setState)(e.target.value as '' | 'banned' | 'reported')} className={select}>
          <option value="">Any status</option>
          <option value="reported">With open reports</option>
          <option value="banned">Banned</option>
        </select>
        <select aria-label="Sort by" value={sort} onChange={(e) => reset(setSort)(e.target.value as UserFilters['sort'])} className={select}>
          <option value="USERNAME">Name</option>
          <option value="REGISTERED">Newest</option>
          <option value="REPORTS">Most reports</option>
        </select>
      </div>

      {users.isPending && (
        <p role="status" className="text-sm text-ink-soft">
          Loading…
        </p>
      )}
      {users.isError && (
        <p role="alert" className="text-sm text-danger">
          {describeError(users.error)}
        </p>
      )}
      {users.data && users.data.items.length === 0 && <p className="text-sm text-ink-soft">No one matches.</p>}
      {users.data && users.data.items.length > 0 && (
        <>
          <p className="text-xs text-ink-soft">
            {users.data.total} {users.data.total === 1 ? 'person' : 'people'}
          </p>
          <ul aria-label="People" className="flex flex-col gap-3">
            {users.data.items.map((user) => (
              <UserRow key={user.id} user={user} isAdmin={isAdmin} isMe={user.id === me?.id} />
            ))}
          </ul>
          <Pager page={users.data} onPage={setPage} />
        </>
      )}
    </div>
  )
}
