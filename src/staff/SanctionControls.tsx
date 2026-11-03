import { useState } from 'react'
import { describeError } from '../api/errors'
import { Button } from '../components/Button'
import { MUTE_LENGTHS } from './types'
import { useBan, useLiftMute, useMute, useUnban } from './useStaff'

interface Props {
  userId: number
  username: string
  /** When the current status is known, the buttons offer to lift a mute or a ban instead of starting one. */
  status?: { banned: boolean; mutedUntil?: string }
}

const small = 'rounded-full border border-edge px-3 py-1 text-xs transition hover:bg-white/10 disabled:opacity-60'

/** Mute and ban buttons for one person, with the short form each needs. The server decides who may sanction whom. */
export function SanctionControls({ userId, username, status }: Props) {
  const [form, setForm] = useState<'mute' | 'ban' | null>(null)
  const [minutes, setMinutes] = useState(MUTE_LENGTHS[1].minutes)
  const [reason, setReason] = useState('')
  const mute = useMute()
  const liftMute = useLiftMute()
  const ban = useBan()
  const unban = useUnban()

  // The server only reports a mute that is still running.
  const muted = status?.mutedUntil !== undefined
  const banned = status?.banned ?? false
  const error = [mute, liftMute, ban, unban].find((m) => m.isError)?.error
  const busy = mute.isPending || liftMute.isPending || ban.isPending || unban.isPending

  function close() {
    setForm(null)
    setReason('')
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {muted ? (
          <button type="button" className={small} disabled={busy} onClick={() => liftMute.mutate(userId)} aria-label={`Lift the mute of ${username}`}>
            Lift mute
          </button>
        ) : (
          <button type="button" className={small} disabled={busy} onClick={() => setForm(form === 'mute' ? null : 'mute')} aria-label={`Mute ${username}`} aria-expanded={form === 'mute'}>
            Mute…
          </button>
        )}
        {banned ? (
          <button type="button" className={small} disabled={busy} onClick={() => unban.mutate(userId)} aria-label={`Unban ${username}`}>
            Unban
          </button>
        ) : (
          <button type="button" className={`${small} text-danger`} disabled={busy} onClick={() => setForm(form === 'ban' ? null : 'ban')} aria-label={`Ban ${username}`} aria-expanded={form === 'ban'}>
            Ban…
          </button>
        )}
      </div>

      {form && (
        <form
          aria-label={form === 'mute' ? `Mute ${username}` : `Ban ${username}`}
          className="flex flex-col gap-2 rounded-2xl border border-edge bg-black/10 p-3"
          onSubmit={(event) => {
            event.preventDefault()
            const done = { onSuccess: close }
            if (form === 'mute') mute.mutate({ userId, durationMinutes: minutes, reason: reason.trim() }, done)
            else ban.mutate({ userId, reason: reason.trim() }, done)
          }}
        >
          {form === 'mute' && (
            <label className="flex flex-col gap-1 text-xs text-ink-soft">
              For how long
              <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm text-ink">
                {MUTE_LENGTHS.map((length) => (
                  <option key={length.minutes} value={length.minutes}>
                    {length.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs text-ink-soft">
            Reason (shown in the log, optional)
            <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className="rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none" />
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant={form === 'ban' ? 'danger' : 'primary'} disabled={busy} className="!py-1.5 !text-xs">
              {form === 'mute' ? 'Mute' : 'Ban'}
            </Button>
            <Button type="button" variant="ghost" onClick={close} className="!py-1.5 !text-xs">
              Cancel
            </Button>
          </div>
        </form>
      )}

      {error != null && (
        <p role="alert" className="text-xs text-danger">
          {describeError(error)}
        </p>
      )}
    </div>
  )
}
