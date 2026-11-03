import { useState } from 'react'
import { describeError } from '../api/errors'
import { formatFull } from '../chat/format'
import { Pager } from './Pager'
import type { Ban, Mute } from './types'
import { useBans, useLiftMute, useMutes, useUnban } from './useStaff'

function MuteRow({ mute }: { mute: Mute }) {
  const lift = useLiftMute()
  return (
    <li className="flex flex-col gap-1 rounded-2xl border border-edge bg-white/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{mute.user.username}</span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] ${mute.active ? 'bg-danger/15 text-danger' : 'bg-white/10 text-ink-soft'}`}>{mute.active ? `until ${formatFull(mute.expiresAt)}` : `ended ${formatFull(mute.expiresAt)}`}</span>
        {mute.active && (
          <button type="button" disabled={lift.isPending} onClick={() => lift.mutate(mute.user.id)} aria-label={`Lift the mute of ${mute.user.username}`} className="ml-auto rounded-full border border-edge px-3 py-1 text-xs transition hover:bg-white/10 disabled:opacity-60">
            Lift
          </button>
        )}
      </div>
      <p className="text-xs text-ink-soft">
        By {mute.mutedBy.username} on {formatFull(mute.createdAt)}
        {mute.reason && ` · ${mute.reason}`}
      </p>
      {lift.isError && (
        <p role="alert" className="text-xs text-danger">
          {describeError(lift.error)}
        </p>
      )}
    </li>
  )
}

function BanRow({ ban }: { ban: Ban }) {
  const unban = useUnban()
  return (
    <li className="flex flex-col gap-1 rounded-2xl border border-edge bg-white/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{ban.user.username}</span>
        <span className={`rounded-full px-2 py-0.5 text-[11px] ${ban.active ? 'bg-danger/15 text-danger' : 'bg-white/10 text-ink-soft'}`}>{ban.active ? 'banned' : `lifted ${formatFull(ban.liftedAt ?? ban.createdAt)}`}</span>
        {ban.active && (
          <button type="button" disabled={unban.isPending} onClick={() => unban.mutate(ban.user.id)} aria-label={`Unban ${ban.user.username}`} className="ml-auto rounded-full border border-edge px-3 py-1 text-xs transition hover:bg-white/10 disabled:opacity-60">
            Unban
          </button>
        )}
      </div>
      <p className="text-xs text-ink-soft">
        By {ban.bannedBy.username} on {formatFull(ban.createdAt)}
        {ban.reason && ` · ${ban.reason}`}
      </p>
      {unban.isError && (
        <p role="alert" className="text-xs text-danger">
          {describeError(unban.error)}
        </p>
      )}
    </li>
  )
}

/** Who is muted and who is banned, with a way to lift either. "All" also lists the ones that ended. */
export function SanctionsTab() {
  const [activeOnly, setActiveOnly] = useState(true)
  const [mutePage, setMutePage] = useState(0)
  const [banPage, setBanPage] = useState(0)
  const mutes = useMutes(activeOnly, mutePage)
  const bans = useBans(activeOnly, banPage)

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Show" className="flex gap-1.5">
        {[
          { value: true, label: 'Active' },
          { value: false, label: 'All' },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={activeOnly === option.value}
            onClick={() => {
              setActiveOnly(option.value)
              setMutePage(0)
              setBanPage(0)
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm transition ${activeOnly === option.value ? 'bg-brand/25 font-medium text-ink' : 'border border-edge text-ink-soft hover:bg-white/10 hover:text-ink'}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <section aria-label="Mutes" className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-ink-soft">Mutes</h2>
        {mutes.isError && (
          <p role="alert" className="text-sm text-danger">
            {describeError(mutes.error)}
          </p>
        )}
        {mutes.data && mutes.data.items.length === 0 && <p className="text-sm text-ink-soft">No mutes.</p>}
        {mutes.data && mutes.data.items.length > 0 && (
          <>
            <ul aria-label="Mute list" className="flex flex-col gap-3">
              {mutes.data.items.map((mute) => (
                <MuteRow key={mute.id} mute={mute} />
              ))}
            </ul>
            <Pager page={mutes.data} onPage={setMutePage} />
          </>
        )}
      </section>

      <section aria-label="Bans" className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-ink-soft">Bans</h2>
        {bans.isError && (
          <p role="alert" className="text-sm text-danger">
            {describeError(bans.error)}
          </p>
        )}
        {bans.data && bans.data.items.length === 0 && <p className="text-sm text-ink-soft">No bans.</p>}
        {bans.data && bans.data.items.length > 0 && (
          <>
            <ul aria-label="Ban list" className="flex flex-col gap-3">
              {bans.data.items.map((ban) => (
                <BanRow key={ban.id} ban={ban} />
              ))}
            </ul>
            <Pager page={bans.data} onPage={setBanPage} />
          </>
        )}
      </section>
    </div>
  )
}
