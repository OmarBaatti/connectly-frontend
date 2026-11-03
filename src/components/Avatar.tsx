import type { User } from '../auth/session'

/** The user's photo, or their initial on a blue disc when there is none. */
export function Avatar({ user, size = 36 }: { user: Pick<User, 'username' | 'profileImageUrl'> | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.42 }
  if (user?.profileImageUrl) {
    return <img src={user.profileImageUrl} alt="" style={style} className="shrink-0 rounded-full object-cover" />
  }
  return (
    <span
      aria-hidden
      style={style}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-accent-strong font-semibold text-brand-ink"
    >
      {(user?.username ?? '?').charAt(0).toUpperCase()}
    </span>
  )
}
