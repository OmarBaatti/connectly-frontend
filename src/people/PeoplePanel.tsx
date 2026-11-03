import { useState } from 'react'
import { Link } from 'react-router'
import { describeError } from '../api/errors'
import { FilterForm } from './FilterForm'
import { NO_FILTERS, activeFilters, emptyMessage, type PeopleFilters } from './filters'
import { PersonRow } from './PersonRow'
import { ProfileView } from './ProfileView'
import { usePeopleUi } from './peopleUi'
import { useDebounced, usePeople } from './usePeople'

const SEARCH_DELAY_MS = 300

/** The searchable list of people, docked on the left, with filters, and a person's card when you open one. */
export function PeoplePanel() {
  const { open, profileId, openProfile, showList, close } = usePeopleUi()
  const [text, setText] = useState('')
  const [filters, setFilters] = useState<PeopleFilters>(NO_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const q = useDebounced(text.trim(), SEARCH_DELAY_MS)
  const effective = { ...filters, q }
  const active = activeFilters(filters)

  const list = usePeople(effective)

  if (!open) return null

  return (
    <aside
      aria-label="People"
      className="relative flex h-full w-[24rem] shrink-0 flex-col overflow-hidden border-r border-line bg-surface max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:h-[60dvh] max-md:w-auto max-md:rounded-t-3xl max-md:border-t max-md:border-r-0 max-md:shadow-glass"
    >
      {profileId !== null ? (
        <ProfileView id={profileId} onBack={showList} />
      ) : (
        <>
          <header className="flex flex-col gap-3 border-b border-line p-3">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 px-1 font-semibold">People</h2>
              <button
                type="button"
                aria-label="Close people list"
                onClick={close}
                className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-hover hover:text-ink"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="search"
                aria-label="Search people"
                placeholder="Search by name"
                value={text}
                maxLength={50}
                onChange={(e) => setText(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm placeholder:text-ink-soft/60 focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                aria-expanded={showFilters}
                onClick={() => setShowFilters((value) => !value)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 text-sm transition ${showFilters || active > 0 ? 'border-brand bg-brand/15 text-ink' : 'border-line text-ink-soft hover:bg-hover hover:text-ink'}`}
              >
                Filters
                {active > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold text-brand-ink">{active}</span>}
              </button>
            </div>
          </header>

          {showFilters && <FilterForm filters={filters} onChange={setFilters} />}

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {list.isPending && (
              <p role="status" className="p-6 text-center text-sm text-ink-soft">
                Loading…
              </p>
            )}
            {list.isError && (
              <p role="alert" className="p-6 text-center text-sm text-danger">
                {describeError(list.error)}
                {effective.maxDistanceKm !== undefined && (
                  <>
                    {' '}
                    <Link to="/settings/location" className="underline">
                      Set your location
                    </Link>
                  </>
                )}
              </p>
            )}
            {list.data && list.data.people.length === 0 && <p className="p-6 text-center text-sm text-ink-soft">{emptyMessage(effective)}</p>}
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
                      className="rounded-full border border-line px-4 py-1.5 text-xs text-ink-soft transition hover:bg-hover hover:text-ink disabled:opacity-60"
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
