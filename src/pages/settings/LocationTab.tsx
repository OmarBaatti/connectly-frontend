import { useState } from 'react'
import { describeError } from '../../api/errors'
import { Button, FormMessage } from '../../components/Button'
import { LocationChooser } from '../../location/LocationChooser'
import { modeInfo } from '../../location/modes'
import { useClearLocation, useMyLocation } from '../../location/useMyLocation'
import { PrivacySection } from './PrivacySection'

export function LocationTab() {
  const me = useMyLocation().data
  const clear = useClearLocation()
  const [confirming, setConfirming] = useState(false)
  const place = [me?.regionName, me?.countryName].filter(Boolean).join(', ')

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <section aria-label="Current setting" className="rounded-2xl border border-edge p-4 text-sm">
        <p>
          <span className="text-ink-soft">Now: </span>
          <strong>{modeInfo(me?.mode).title}</strong>
        </p>
        {place && (
          <p className="mt-1">
            <span className="text-ink-soft">Your place: </span>
            {place}
          </p>
        )}
      </section>

      <LocationChooser />

      <PrivacySection />

      <section aria-labelledby="forget-heading" className="flex flex-col gap-3 border-t border-edge pt-6">
        <h2 id="forget-heading" className="text-sm font-medium">
          Forget my location
        </h2>
        <p className="text-sm text-ink-soft">
          Erases the position and the place Connectly stored and makes you anonymous. Your messages stay, with the visitor badge.
        </p>
        {confirming ? (
          <div className="flex items-center gap-2 text-sm">
            <span>Are you sure?</span>
            <Button
              variant="danger"
              disabled={clear.isPending}
              onClick={() => clear.mutate(undefined, { onSettled: () => setConfirming(false) })}
            >
              Erase it
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button variant="danger" className="self-start" onClick={() => setConfirming(true)} disabled={!me?.positionUpdatedAt}>
            Forget my location
          </Button>
        )}
        <FormMessage error={clear.isError ? describeError(clear.error) : null} success={clear.isSuccess ? 'Your location was erased.' : null} />
      </section>
    </div>
  )
}
