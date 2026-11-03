import { describeError } from '../api/errors'
import { Button, FormMessage } from '../components/Button'
import { useMapStore } from '../map/mapStore'
import { SubjectIcon } from '../subjects/SubjectIcon'
import { PersonAvatar } from './PersonAvatar'
import { placeOf } from './types'
import { useStartConversation } from '../social/useSocial'
import { useProfile, useSendFriendRequest } from './usePeople'

/** A person's card inside the panel: who they are, where, whether they are online, and how you are connected. */
export function ProfileView({ id, onBack }: { id: number; onBack: () => void }) {
  const profile = useProfile(id)
  const send = useSendFriendRequest()
  const message = useStartConversation()
  const map = useMapStore((s) => s.map)
  const person = profile.data

  const location = person?.location
  const place = location ? placeOf({ regionName: location.regionName, countryName: location.countryName }) : ''
  const hasPin = location?.latitude != null && location.longitude != null

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pt-3">
        <button type="button" onClick={onBack} className="rounded-lg px-2 py-1 text-sm text-ink-soft transition hover:bg-hover hover:text-ink">
          ← People
        </button>
      </div>

      {profile.isPending && (
        <p role="status" className="p-6 text-center text-sm text-ink-soft">
          Loading…
        </p>
      )}
      {profile.isError && (
        <p role="alert" className="p-6 text-center text-sm text-danger">
          {describeError(profile.error)}
        </p>
      )}

      {person && (
        <div className="flex flex-col items-center gap-3 overflow-y-auto px-6 py-5 text-center">
          <PersonAvatar username={person.username ?? '?'} profileImageUrl={person.profileImageUrl} online={person.online ?? false} size={88} />
          <div>
            <h2 className="text-lg font-semibold">{person.username}</h2>
            {person.firstName && <p className="text-sm text-ink-soft">{person.firstName}</p>}
          </div>
          <p className="text-sm">{person.online ? <span className="text-[#3ddc84]">Online now</span> : <span className="text-ink-soft">Offline</span>}</p>
          {(person.interests?.length ?? 0) > 0 && (
            <ul aria-label="Interests" className="flex flex-wrap justify-center gap-1.5">
              {person.interests?.map((interest) => (
                <li key={interest.id} className="flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pr-2.5 pl-1 text-xs">
                  <SubjectIcon subject={{ name: interest.name ?? '', emoji: interest.emoji ?? undefined, imageUrl: interest.imageUrl ?? undefined }} size={20} />
                  {interest.name}
                </li>
              ))}
            </ul>
          )}
          <dl className="grid w-full grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-left text-sm">
            <dt className="text-ink-soft">Place</dt>
            <dd>{place || 'Not shared'}</dd>
            <dt className="text-ink-soft">Member since</dt>
            <dd>{person.registeredAt ? new Date(person.registeredAt).toLocaleDateString('en', { dateStyle: 'medium' }) : ''}</dd>
            {person.role && person.role !== 'USER' && (
              <>
                <dt className="text-ink-soft">Role</dt>
                <dd className="capitalize">{person.role.toLowerCase()}</dd>
              </>
            )}
          </dl>

          <div className="flex w-full flex-col gap-2 pt-1">
            {person.relationship === 'NONE' && (
              <Button disabled={send.isPending || send.isSuccess} onClick={() => send.mutate(id)}>
                {send.isPending ? 'Sending…' : 'Add friend'}
              </Button>
            )}
            {person.relationship === 'REQUEST_SENT' && <p className="text-sm text-ink-soft">Friend request sent. Waiting for an answer.</p>}
            {person.relationship === 'REQUEST_RECEIVED' && <p className="text-sm text-brand">{person.username} wants to be your friend.</p>}
            {person.relationship === 'FRIENDS' && <p className="text-sm text-brand">You are friends.</p>}
            {person.canMessage === false ? (
              <p className="text-sm text-ink-soft">{person.username} only accepts messages from friends.</p>
            ) : (
              <Button variant={person.relationship === 'NONE' ? 'ghost' : 'primary'} disabled={message.isPending} onClick={() => message.mutate(id)}>
                {message.isPending ? 'Opening…' : 'Message'}
              </Button>
            )}
            <FormMessage error={send.isError ? describeError(send.error) : message.isError ? describeError(message.error) : null} />
            {hasPin && map && (
              <Button
                variant="ghost"
                onClick={() => map.flyTo({ center: [location.longitude!, location.latitude!], zoom: 9, duration: 900 })}
              >
                Show on map
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
