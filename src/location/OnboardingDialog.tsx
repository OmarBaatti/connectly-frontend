import { useEffect, useState } from 'react'
import { useSession } from '../auth/session'
import { LocationChooser } from './LocationChooser'
import { usePickStore } from './pickStore'
import { useMyLocation } from './useMyLocation'

const key = (userId: number | undefined) => `connectly.onboarded.${userId ?? 'anon'}`

function seen(userId: number | undefined): boolean {
  try {
    return localStorage.getItem(key(userId)) === '1'
  } catch {
    return false
  }
}

function markSeen(userId: number | undefined) {
  try {
    localStorage.setItem(key(userId), '1')
  } catch {
    /* it will be offered again next time */
  }
}

/**
 * The first thing a new user sees on the map: how much of their location other people can see, and a choice.
 * Shown once, only to someone who has never set a location; closing it leaves them anonymous.
 */
export function OnboardingDialog() {
  const user = useSession((s) => s.user)
  const me = useMyLocation().data
  const picking = usePickStore((s) => s.mode !== null)
  const [dismissed, setDismissed] = useState(false)

  const neverSet = me !== undefined && me.mode === 'ANONYMOUS' && !me.positionUpdatedAt
  const open = neverSet && !dismissed && !picking && !seen(user?.id)

  const close = () => {
    markSeen(user?.id)
    setDismissed(true)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!open) return null

  return (
    <div className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="glass-strong w-full max-w-lg rounded-3xl p-6">
        <h2 id="onboarding-title" className="text-xl font-semibold">
          Welcome{user?.firstName ? `, ${user.firstName}` : ''}
        </h2>
        <p className="mt-1 mb-5 text-sm text-ink-soft">
          Connectly is a map of people and chats. You decide how much of your location others can see, and you can change it any
          time in Settings.
        </p>
        <LocationChooser onDone={close} />
        <button type="button" onClick={close} className="mt-4 text-sm text-ink-soft underline-offset-2 hover:underline">
          Not now
        </button>
      </div>
    </div>
  )
}
