import { useState } from 'react'
import { useNavigate } from 'react-router'
import { describeError } from '../api/errors'
import { localizeTimes } from '../chat/format'
import { Button, FormMessage } from '../components/Button'
import { MODES, modeInfo, type LocationMode } from './modes'
import { usePickStore } from './pickStore'
import { currentPosition, useMyLocation, useUpdateLocation } from './useMyLocation'

/**
 * The three privacy modes as cards, and what is needed to apply the chosen one: nothing for anonymous, and for the
 * other two a position, taken from the browser or picked on the map. Someone who already has a position can switch
 * mode without giving one again, or move it (the server allows that once a day).
 */
export function LocationChooser({ onDone }: { onDone?: () => void }) {
  const me = useMyLocation().data
  const update = useUpdateLocation()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<LocationMode | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  // Read once: whether the daily limit on moving your position still applies is not worth a re-render every second.
  const [now] = useState(() => Date.now())

  const mode = chosen ?? me?.mode ?? 'ANONYMOUS'
  const info = modeInfo(mode)
  const hasPosition = Boolean(me?.positionUpdatedAt)
  const changeAllowedAfter = me?.positionChangeAllowedAfter ? new Date(me.positionChangeAllowedAfter) : null
  const locked = changeAllowedAfter !== null && changeAllowedAfter.getTime() > now
  const unchanged = mode === me?.mode

  async function apply(change: Parameters<typeof update.mutateAsync>[0]) {
    setProblem(null)
    try {
      await update.mutateAsync(change)
      onDone?.()
    } catch (e) {
      setProblem(localizeTimes(describeError(e)))
    }
  }

  async function locateWithBrowser() {
    setProblem(null)
    setLocating(true)
    try {
      await apply({ mode, ...(await currentPosition()) })
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Your position could not be found.')
    } finally {
      setLocating(false)
    }
  }

  function pickOnMap() {
    usePickStore.getState().start(mode)
    onDone?.()
    navigate('/')
  }

  const busy = update.isPending || locating

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-ink-soft">Who can see where you are</legend>
        {MODES.map((option) => (
          <label
            key={option.id}
            className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition ${
              mode === option.id ? 'border-brand bg-brand/10' : 'border-edge hover:bg-hover/60'
            }`}
          >
            <input
              type="radio"
              name="location-mode"
              value={option.id}
              checked={mode === option.id}
              onChange={() => {
                setChosen(option.id)
                setProblem(null)
              }}
              className="mt-1 accent-[var(--accent)]"
            />
            <span>
              <span className="block text-sm font-medium">{option.title}</span>
              <span className="mt-0.5 block text-xs text-ink-soft">{option.description}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-3">
        {!info.needsPosition ? (
          <Button className="self-start" disabled={busy || unchanged} onClick={() => void apply({ mode })}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        ) : (
          <>
            {hasPosition && !unchanged && (
              <Button className="self-start" disabled={busy} onClick={() => void apply({ mode })}>
                {busy ? 'Saving…' : 'Switch, keep my place'}
              </Button>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant={hasPosition ? 'ghost' : 'primary'} disabled={busy || locked} onClick={() => void locateWithBrowser()}>
                {locating ? 'Finding you…' : hasPosition ? 'Update from my location' : 'Use my current location'}
              </Button>
              <Button variant="ghost" disabled={busy || locked} onClick={pickOnMap}>
                Pick a place on the map
              </Button>
            </div>
            {locked && changeAllowedAfter && (
              <p className="text-xs text-ink-soft">
                You can move your position again after {changeAllowedAfter.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })}.
              </p>
            )}
          </>
        )}
        <FormMessage error={problem} />
      </div>
    </div>
  )
}
