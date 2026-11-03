import { useSyncExternalStore } from 'react'

/** Below this width (Tailwind's `md`) the panels become sheets at the bottom of the screen. */
export const NARROW_QUERY = '(max-width: 767px)'

function subscribe(notify: () => void) {
  const query = window.matchMedia(NARROW_QUERY)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/** Whether the screen is phone-sized, following rotation and resizing. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  )
}
