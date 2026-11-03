import { create } from 'zustand'
import type { components } from '../api/schema'

export type User = components['schemas']['UserResponse']

/**
 * The access token lives only in memory, so a script injected into the page cannot find it in storage.
 * The long-lived part of the login is the refresh cookie, which scripts cannot read at all and which the
 * browser keeps for 30 days: on every page load the app trades it for a new access token (see refresh.ts),
 * so nothing about the login needs to be stored by the page itself.
 */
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
  setSession: (token, user) => set({ token, user }),
  setUser: (user) => set({ user }),
  clear: () => set({ token: null, user: null }),
}))
