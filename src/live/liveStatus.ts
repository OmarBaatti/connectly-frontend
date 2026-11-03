import { create } from 'zustand'
import type { LiveStatus } from './liveClient'

interface LiveStatusState {
  status: LiveStatus
  set: (status: LiveStatus) => void
}

export const useLiveStatus = create<LiveStatusState>((set) => ({ status: 'off', set: (status) => set({ status }) }))

/** How long between polls while the socket is up: only a safety net, since changes arrive by themselves. */
export const LIVE_POLL_MS = 60_000

/** The polling interval to use: the given one, or the slow safety net while the live connection is working. */
export function usePollMs(fastMs: number): number {
  return useLiveStatus((s) => (s.status === 'live' ? Math.max(fastMs, LIVE_POLL_MS) : fastMs))
}
