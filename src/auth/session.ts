import { create } from 'zustand'
import type { components } from '../api/schema'

export type User = components['schemas']['UserResponse']

/**
 * The access token lives only in memory, so a script injected into the page cannot find it in storage.
 * The long-lived part of the login is the refresh cookie, which scripts cannot read at all. This hint
 * only says "this browser had a login", so a first-time visitor does not trigger a pointless refresh call.
 */
const HINT = 'connectly.session'

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(HINT) === '1'
  } catch {
    return false
  }
}

function setHint(on: boolean) {
  try {
    if (on) localStorage.setItem(HINT, '1')
    else localStorage.removeItem(HINT)
  } catch {
    /* storage blocked: the user simply logs in again after a reload */
  }
}

interface SessionState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User) => void
  setUser: (user: User) => void
  clear: () => void
}

export const useSession = create<SessionState>((set) => ({
  token: null,
  user: null,
  setSession: (token, user) => {
    setHint(true)
    set({ token, user })
  },
  setUser: (user) => set({ user }),
  clear: () => {
    setHint(false)
    set({ token: null, user: null })
  },
}))
