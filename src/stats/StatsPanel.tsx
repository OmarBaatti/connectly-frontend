import { useState, type ReactNode } from 'react'
import { describeError } from '../api/errors'
import { PersonAvatar } from '../people/PersonAvatar'
import { usePeopleUi } from '../people/peopleUi'
import { roomOf, type Selection } from '../zones/selection'
import { useZoneData } from '../zones/useZoneData'
import { useZoneStore } from '../zones/zoneStore'
import { BarChart } from './BarChart'
import { useStatsUi, type StatsTab } from './statsUi'
import { compact, KIND_LABEL, totalsOf, type CountryRank } from './types'
import { useCountryStats, useMyStats, useRoomActivity, useTopPeople, useTopRooms, type Period } from './useStats'

const PERIODS: Period[] = [7, 30, 90]

function Loading() {
  return (
    <p role="status" className="p-6 text-center text-sm text-ink-soft">
      Loading…
    </p>
  )
}

function Failed({ error }: { error: unknown }) {
  return (
    <p role="alert" className="p-6 text-center text-sm text-danger">
      {describeError(error)}
    </p>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-edge bg-white/5 px-3 py-2.5">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      {hint && <p className="text-[11px] text-ink-soft">{hint}</p>}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="px-1 text-xs font-medium tracking-wide text-ink-soft uppercase">{title}</h3>
      {children}
    </section>
  )
}

function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div role="group" aria-label="Period" className="flex gap-1">
      {PERIODS.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={value === p}
          onClick={() => onChange(p)}
          className={`rounded-full px-3 py-1 text-xs transition ${value === p ? 'bg-brand/25 font-medium text-ink' : 'border border-edge text-ink-soft hover:bg-white/10 hover:text-ink'}`}
        >
          {p} days
        </button>
      ))}
    </div>
  )
}

/** A row with a bar behind it whose length is the value against the largest one in the list. */
function BarRow({ label, sub, value, max, unit, onOpen, openLabel }: { label: ReactNode; sub?: string; value: number; max: number; unit: string; onOpen?: () => void; openLabel?: string }) {
  const content = (
    <>
      <span aria-hidden className="absolute inset-y-0 left-0 bg-brand/15" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }} />
      <span className="relative flex items-center gap-2 text-sm">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{label}</span>
          {sub && <span className="block truncate text-xs text-ink-soft">{sub}</span>}
        </span>
        <span className="shrink-0 tabular-nums">
          {compact(value)} <span className="text-xs text-ink-soft">{value === 1 ? unit.replace(/s$/, '') : unit}</span>
        </span>
      </span>
    </>
  )
  return (
    <li className="relative overflow-hidden rounded-xl">
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-label={openLabel} className="relative block w-full px-3 py-2 text-left transition hover:bg-white/5">
          {content}
        </button>
      ) : (
        <div className="relative px-3 py-2">{content}</div>
      )}
    </li>
  )
}

function describe(selection: Selection): { title: string; subtitle: string } | null {
  switch (selection.level) {
    case 'global':
      return { title: 'Global chat', subtitle: 'Everyone on Connectly' }
    case 'subject':
      return { title: selection.subject.name, subtitle: 'Subject chat' }
    case 'country':
      return { title: selection.country.name, subtitle: 'Country chat' }
    case 'region':
      return { title: selection.region.name, subtitle: `Region chat · ${selection.country.name}` }
    default:
      return null
  }
}

/** The numbers of whatever is selected on the map: a message chart for its room, and the community size of a country. */
function Here({ period }: { period: Period }) {
  const selection = useZoneStore((s) => s.selection)
  const select = useZoneStore((s) => s.select)
  const globalRoomId = useZoneData().data?.globalRoomId
  const room = roomOf(selection, globalRoomId)
  const activity = useRoomActivity(room, period)
  const countries = useCountryStats(250)
  const about = describe(selection)

  if (!about || room === undefined) {
    return (
      <div className="flex flex-col items-center gap-3 p-6 text-center text-sm text-ink-soft">
        <p>Click a country or region on the map to see how active it is.</p>
        <button type="button" onClick={() => select({ level: 'global' })} className="rounded-xl border border-edge px-4 py-2 text-ink transition hover:bg-white/10">
          Show the global numbers
        </button>
      </div>
    )
  }

  const country: CountryRank | undefined =
    selection.level === 'country' || selection.level === 'region' ? countries.data?.find((c) => c.code === selection.country.code) : undefined
  const points = activity.data ?? []
  const totals = totalsOf(points)

  return (
    <div className="flex flex-col gap-4">
      <div className="px-1">
        <h3 className="font-semibold">{about.title}</h3>
        <p className="text-xs text-ink-soft">{about.subtitle}</p>
      </div>
      {activity.isPending && <Loading />}
      {activity.isError && <Failed error={activity.error} />}
      {activity.data && (
        <>
          <dl className="grid grid-cols-2 gap-2">
            <Tile label={`Messages, ${period} days`} value={compact(totals.messages)} />
            <Tile label="Most writers in a day" value={compact(totals.peakAuthors)} />
            <Tile label="Days with activity" value={`${totals.activeDays} / ${points.length}`} />
            <Tile
              label="Busiest day"
              value={totals.busiestDay ? new Date(`${totals.busiestDay.date}T12:00:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' }) : '—'}
              hint={totals.busiestDay ? `${totals.busiestDay.messages} messages` : undefined}
            />
          </dl>
          <BarChart points={points} label={`Messages per day in ${about.title}`} />
        </>
      )}
      {country && (
        <Section title="Community">
          <dl className="grid grid-cols-2 gap-2">
            <Tile label="People who show a place" value={compact(country.users)} hint={`in ${country.name}`} />
            <Tile label="Messages, all time" value={compact(country.messages)} hint="in its chats" />
          </dl>
        </Section>
      )}
    </div>
  )
}

function Community({ period }: { period: Period }) {
  const countries = useCountryStats(8)
  const rooms = useTopRooms(period)
  const people = useTopPeople(period)
  const openProfile = usePeopleUi((s) => s.openProfile)
  const select = useZoneStore((s) => s.select)
  const zones = useZoneData().data

  const maxCountry = Math.max(0, ...(countries.data ?? []).map((c) => c.users))
  const maxRoom = Math.max(0, ...(rooms.data ?? []).map((r) => r.messages))
  const maxPerson = Math.max(0, ...(people.data ?? []).map((p) => p.messages))

  return (
    <div className="flex flex-col gap-5">
      <Section title="Biggest countries">
        {countries.isPending && <Loading />}
        {countries.isError && <Failed error={countries.error} />}
        {countries.data && countries.data.length === 0 && <p className="px-3 text-sm text-ink-soft">No one has shared a place yet.</p>}
        {countries.data && countries.data.length > 0 && (
          <ul aria-label="Biggest countries">
            {countries.data.map((c) => (
              <BarRow key={c.code} label={c.name} sub={`${compact(c.messages)} ${c.messages === 1 ? 'message' : 'messages'}`} value={c.users} max={maxCountry} unit={c.users === 1 ? 'person' : 'people'} />
            ))}
          </ul>
        )}
      </Section>

      <Section title={`Most active chats, ${period} days`}>
        {rooms.isPending && <Loading />}
        {rooms.isError && <Failed error={rooms.error} />}
        {rooms.data && rooms.data.length === 0 && <p className="px-3 text-sm text-ink-soft">Nothing was written in this period.</p>}
        {rooms.data && rooms.data.length > 0 && (
          <ul aria-label="Most active chats">
            {rooms.data.map((r) => {
              const country = r.type === 'COUNTRY' ? zones?.countries?.find((z) => z.roomId === r.id) : undefined
              const open = country?.code && country.name ? () => select({ level: 'country', country: { code: country.code!, name: country.name!, roomId: r.id } }) : undefined
              return (
                <BarRow
                  key={r.id}
                  label={r.name}
                  sub={`${KIND_LABEL[r.type]} · ${r.authors} ${r.authors === 1 ? 'writer' : 'writers'}`}
                  value={r.messages}
                  max={maxRoom}
                  unit="messages"
                  onOpen={open}
                  openLabel={`Open ${r.name} on the map`}
                />
              )
            })}
          </ul>
        )}
      </Section>

      <Section title={`Most active people, ${period} days`}>
        {people.isPending && <Loading />}
        {people.isError && <Failed error={people.error} />}
        {people.data && people.data.length === 0 && <p className="px-3 text-sm text-ink-soft">No one has written in this period.</p>}
        {people.data && people.data.length > 0 && (
          <ul aria-label="Most active people">
            {people.data.map((p) => (
              <BarRow
                key={p.id}
                label={
                  <span className="flex items-center gap-2">
                    <PersonAvatar username={p.username} profileImageUrl={p.profileImageUrl} online={false} size={22} />
                    <span className="truncate">{p.username}</span>
                  </span>
                }
                sub={`${p.rooms} ${p.rooms === 1 ? 'chat' : 'chats'}`}
                value={p.messages}
                max={maxPerson}
                unit="messages"
                onOpen={() => openProfile(p.id)}
                openLabel={`Open ${p.username}'s profile`}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

function Me() {
  const mine = useMyStats()
  if (mine.isPending) return <Loading />
  if (mine.isError) return <Failed error={mine.error} />
  const s = mine.data
  const maxRoom = Math.max(0, ...s.favoriteRooms.map((r) => r.messages))
  const maxEmoji = Math.max(0, ...s.reactionsReceivedByEmoji.map((e) => e.count))
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-2 gap-2">
        <Tile label="Chat messages" value={compact(s.roomMessages)} />
        <Tile label="Private messages" value={compact(s.directMessages)} />
        <Tile label="Reactions given" value={compact(s.reactionsGiven)} />
        <Tile label="Reactions received" value={compact(s.reactionsReceived)} />
        <Tile label="Friends" value={compact(s.friends)} />
        <Tile label="First message" value={s.firstMessageAt ? new Date(s.firstMessageAt).toLocaleDateString('en', { dateStyle: 'medium' }) : '—'} />
      </dl>
      <Section title="Where you write most">
        {s.favoriteRooms.length === 0 ? (
          <p className="px-3 text-sm text-ink-soft">Write in a chat and it will show up here.</p>
        ) : (
          <ul aria-label="Your favourite chats">
            {s.favoriteRooms.map((r) => (
              <BarRow key={r.id} label={r.name} value={r.messages} max={maxRoom} unit="messages" />
            ))}
          </ul>
        )}
      </Section>
      {s.reactionsReceivedByEmoji.length > 0 && (
        <Section title="Reactions you received">
          <ul aria-label="Reactions you received">
            {s.reactionsReceivedByEmoji.map((e) => (
              <BarRow key={e.emoji} label={<span className="text-lg">{e.emoji}</span>} value={e.count} max={maxEmoji} unit={e.count === 1 ? 'time' : 'times'} />
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}

const TABS: { id: StatsTab; label: string }[] = [
  { id: 'here', label: 'Here' },
  { id: 'community', label: 'Community' },
  { id: 'me', label: 'Me' },
]

/** Statistics on the left of the map: the selected place, the whole community, and your own numbers. */
export function StatsPanel() {
  const { open, tab, setTab, close } = useStatsUi()
  const [period, setPeriod] = useState<Period>(30)
  if (!open) return null

  return (
    <aside
      aria-label="Statistics"
      className="glass-strong pointer-events-auto absolute top-[8.25rem] bottom-12 left-4 z-10 flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl"
    >
      <header className="flex flex-col gap-2 border-b border-edge p-3">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 px-1 font-semibold">Statistics</h2>
          <button
            type="button"
            aria-label="Close statistics"
            onClick={close}
            className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-white/10 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div role="tablist" aria-label="Statistics sections" className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1 text-xs transition ${tab === t.id ? 'bg-brand/25 font-medium text-ink' : 'text-ink-soft hover:bg-white/10 hover:text-ink'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'me' && <PeriodPicker value={period} onChange={setPeriod} />}
      </header>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === 'here' && <Here period={period} />}
        {tab === 'community' && <Community period={period} />}
        {tab === 'me' && <Me />}
      </div>
    </aside>
  )
}

