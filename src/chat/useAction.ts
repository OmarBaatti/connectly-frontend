import { useState } from 'react'
import { describeError } from '../api/errors'
import { localizeTimes } from './format'

/** Runs an async action while tracking whether it is running and what went wrong, in words fit for the screen. */
export function useAction() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setPending(true)
    setError(null)
    try {
      await action()
      return true
    } catch (e) {
      setError(localizeTimes(describeError(e)))
      return false
    } finally {
      setPending(false)
    }
  }

  return { run, pending, error, clear: () => setError(null) }
}
