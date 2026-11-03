import { useSubjects } from '../subjects/useSubjects'
import { SubjectIcon } from '../subjects/SubjectIcon'
import { useRegionRooms, useZoneData } from '../zones/useZoneData'
import { DISTANCE_STEPS, activeFilters, cleared, type PeopleFilters } from './filters'

const select = 'w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none'

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs transition ${on ? 'border-brand bg-brand/20 font-medium text-ink' : 'border-line text-ink-soft hover:bg-hover hover:text-ink'}`}
    >
      {label}
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-0.5 text-xs font-medium tracking-wide text-ink-soft uppercase">{title}</legend>
      {children}
    </fieldset>
  )
}

/** Where, how far, which interests, and who: the filters of the people list. All of them apply together. */
export function FilterForm({ filters, onChange }: { filters: PeopleFilters; onChange: (next: PeopleFilters) => void }) {
  const zones = useZoneData().data
  const regions = useRegionRooms(filters.countryCode ?? null).data
  const subjects = useSubjects().data ?? []
  const set = (change: Partial<PeopleFilters>) => onChange({ ...filters, ...change })

  const countries = [...(zones?.countries ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
  const step = filters.maxDistanceKm === undefined ? 0 : DISTANCE_STEPS.indexOf(filters.maxDistanceKm as (typeof DISTANCE_STEPS)[number]) + 1
  const interest = (id: number) => (filters.interests.includes(id) ? filters.interests.filter((i) => i !== id) : [...filters.interests, id].slice(-10))

  return (
    <form aria-label="Filters" className="flex flex-col gap-4 border-b border-line bg-surface-2/50 p-3" onSubmit={(e) => e.preventDefault()}>
      <Section title="Place">
        <select
          aria-label="Country"
          className={select}
          value={filters.countryCode ?? ''}
          onChange={(e) => set({ countryCode: e.target.value || undefined, regionCode: undefined })}
        >
          <option value="">Any country</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {filters.countryCode && (regions?.length ?? 0) > 0 && (
          <select aria-label="Region" className={select} value={filters.regionCode ?? ''} onChange={(e) => set({ regionCode: e.target.value || undefined })}>
            <option value="">Any region</option>
            {regions?.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        )}
      </Section>

      <Section title="Distance from you">
        <input
          type="range"
          aria-label="Distance"
          aria-valuetext={step === 0 ? 'Any distance' : `Within ${DISTANCE_STEPS[step - 1]} kilometres`}
          min={0}
          max={DISTANCE_STEPS.length}
          step={1}
          value={step}
          onChange={(e) => {
            const index = Number(e.target.value)
            set({ maxDistanceKm: index === 0 ? undefined : DISTANCE_STEPS[index - 1] })
          }}
          className="w-full accent-[var(--accent)]"
        />
        <p className="text-xs text-ink-soft">{step === 0 ? 'Any distance' : `Within ${DISTANCE_STEPS[step - 1].toLocaleString('en')} km`} · measured to their approximate pin</p>
      </Section>

      {subjects.length > 0 && (
        <Section title="Interests">
          <div className="flex flex-wrap gap-1.5">
            {subjects.map((s) => {
              const on = filters.interests.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ interests: interest(s.id) })}
                  className={`flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-1 text-xs transition ${on ? 'border-brand bg-brand/20 font-medium text-ink' : 'border-line text-ink-soft hover:bg-hover hover:text-ink'}`}
                >
                  <SubjectIcon subject={s} size={20} />
                  {s.name}
                </button>
              )
            })}
          </div>
        </Section>
      )}

      <Section title="Who">
        <div className="flex gap-1.5">
          <Toggle label="Friends" on={filters.friendsOnly} onClick={() => set({ friendsOnly: !filters.friendsOnly })} />
          <Toggle label="Online now" on={filters.onlineOnly} onClick={() => set({ onlineOnly: !filters.onlineOnly })} />
        </div>
      </Section>

      {activeFilters(filters) > 0 && (
        <button type="button" onClick={() => onChange(cleared(filters))} className="self-start text-xs text-brand underline-offset-2 hover:underline">
          Clear filters
        </button>
      )}
    </form>
  )
}
