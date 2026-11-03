import { useState } from 'react'
import { Link } from 'react-router'
import { describeError } from '../api/errors'
import { useZoneStore } from '../zones/zoneStore'
import { PersonRow } from './PersonRow'
import { ProfileView } from './ProfileView'
import { usePeopleUi } from './peopleUi'
import type { PeopleScope } from './types'
import { useDebounced, usePeople } from './usePeople'

const SEARCH_DELAY_MS = 300

function Chip({ label, active, disabled, title, onClick }: { label: string; active: boolean; disabled?: boolean; title?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'bg-brand/25 font-medium text-ink' : 'border border-edge text-ink-soft hover:bg-white/10 hover:text-ink'
      }`}
    >
      {label}
    </button>
  )
}

/** The searchable list of people on the left of the map, with filters, and a person's card when you open one. */
export function PeoplePanel() {
  const { open, profileId, openProfile, showList, close } = usePeopleUi()
  const selection = useZoneStore((s) => s.selection)
  const [text, setText] = useState('')
  const [scope, setScope] = useState<PeopleScope>('ALL')
  const q = useDebounced(text.trim(), SEARCH_DELAY_MS)

  // "This zone" follows what is selected on the map: the region when there is one, else the country.
  const zone =
    selection.level === 'region'
      ? { name: selection.region.name, countryCode: selection.country.code, regionCode: selection.region.code }
      : selection.level === 'country'
        ? { name: selection.country.name, countryCode: selection.country.code, regionCode: undefined }
        : null
  const effective: PeopleScope = scope === 'ZONE' && !zone ? 'ALL' : scope

  const list = usePeople({ q, scope: effective, countryCode: effective === 'ZONE' ? zone?.countryCode : undefined, regionCode: effective === 'ZONE' ? zone?.regionCode : undefined })

  if (!open) return null

  return (
    <aside
      aria-label="People"
      className="glass-strong pointer-events-auto absolute top-[8.25rem] bottom-12 left-4 z-10 flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl max-md:top-auto max-md:right-2 max-md:bottom-2 max-md:left-2 max-md:h-[60dvh] max-md:w-auto"
    >
      {profileId !== null ? (
        <ProfileView id={profileId} onBack={showList} />
      ) : (
        <>
          <header className="flex flex-col gap-3 border-b border-edge p-3">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 px-1 font-semibold">People</h2>
              <button
                type="button"
                aria-label="Close people list"
                onClick={close}
                className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-white/10 hover:text-ink"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <input
              type="search"
              aria-label="Search people"
              placeholder="Search by name"
              value={text}
              maxLength={50}
              onChange={(e) => setText(e.target.value)}
              className="rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm placeholder:text-ink-soft/60 focus:border-brand focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter people">
              <Chip label="All" active={effective === 'ALL'} onClick={() => setScope('ALL')} />
              <Chip label="Near me" active={effective === 'NEARBY'} onClick={() => setScope('NEARBY')} />
              <Chip
                label={zone ? `In ${zone.name}` : 'In this zone'}
                active={effective === 'ZONE'}
                disabled={!zone}
                title={zone ? undefined : 'Select a country or region on the map first'}
                onClick={() => setScope('ZONE')}
              />
              <Chip label="Friends" active={effective === 'FRIENDS'} onClick={() => setScope('FRIENDS')} />
              <Chip label="Online" active={effective === 'ONLINE'} onClick={() => setScope('ONLINE')} />
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {list.isPending && (
              <p role="status" className="p-6 text-center text-sm text-ink-soft">
                Loading…
              </p>
            )}
            {list.isError && (
              <p role="alert" className="p-6 text-center text-sm text-danger">
                {describeError(list.error)}
                {effective === 'NEARBY' && (
                  <>
                    {' '}
                    <Link to="/settings/location" className="underline">
                      Set your location
                    </Link>
                  </>
                )}
              </p>
            )}
            {list.data && list.data.people.length === 0 && (
              <p className="p-6 text-center text-sm text-ink-soft">
                {q ? `No one matches "${q}".` : effective === 'FRIENDS' ? 'You have no friends here yet.' : effective === 'ONLINE' ? 'No one else is online right now.' : 'No one to show.'}
              </p>
            )}
            {list.data && list.data.people.length > 0 && (
              <>
                <p className="px-3 pb-1 text-xs text-ink-soft">
                  {list.data.total} {list.data.total === 1 ? 'person' : 'people'}
                </p>
                <ul aria-label="People list">
                  {list.data.people.map((person) => (
                    <PersonRow key={person.id} person={person} onOpen={() => openProfile(person.id)} />
                  ))}
                </ul>
                {list.hasNextPage && (
                  <div className="flex justify-center py-3">
                    <button
                      type="button"
                      disabled={list.isFetchingNextPage}
                      onClick={() => void list.fetchNextPage()}
                      className="rounded-full border border-edge px-4 py-1.5 text-xs text-ink-soft transition hover:bg-white/10 hover:text-ink disabled:opacity-60"
                    >
                      {list.isFetchingNextPage ? 'Loading…' : 'Show more'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </aside>
  )
}
