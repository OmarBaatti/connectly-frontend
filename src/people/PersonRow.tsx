import { PersonAvatar } from './PersonAvatar'
import { placeOf, type Person } from './types'

/** One person in the list: picture, name, where they are, and how far. Click for their card. */
export function PersonRow({ person, onOpen }: { person: Person; onOpen: () => void }) {
  const place = placeOf(person)
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/10 focus-visible:bg-white/10"
      >
        <PersonAvatar username={person.username} profileImageUrl={person.profileImageUrl} online={person.online} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{person.username}</span>
          <span className="block truncate text-xs text-ink-soft">{place || (person.online ? 'Online now' : 'Location not shared')}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-xs text-ink-soft">
          {person.distanceKm !== undefined && <span>{person.distanceKm < 10 ? person.distanceKm.toFixed(1) : Math.round(person.distanceKm)} km</span>}
          {person.relationship === 'FRIENDS' && <span className="rounded-full bg-brand/20 px-2 py-0.5 text-brand">Friend</span>}
        </span>
      </button>
    </li>
  )
}
