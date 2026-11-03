import { Avatar } from '../components/Avatar'

/** A person's picture with a green dot when they are online. */
export function PersonAvatar({ username, profileImageUrl, online, size = 40 }: { username: string; profileImageUrl?: string; online: boolean; size?: number }) {
  return (
    <span className="relative inline-block shrink-0">
      <Avatar user={{ username, profileImageUrl }} size={size} />
      {online && (
        <span
          role="img"
          aria-label="Online"
          className="absolute right-0 bottom-0 size-3 rounded-full bg-[#3ddc84] ring-2 ring-[var(--glass-strong)]"
        />
      )}
    </span>
  )
}
