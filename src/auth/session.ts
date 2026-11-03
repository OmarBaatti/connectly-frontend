import { create } from 'zustand'
import type { components } from '../api/schema'

export type User = components['schemas']['UserResponse']

const KEY = 'connectly.session'

interface Stored {
  token: string
  user: User
  expiresAt: number
}

/** Storage can be missing or throw (private windows, blocked site data), so every access is guarded. */
function load(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as Stored
    return stored.token && stored.expiresAt > Date.now() ? stored : null
  } catch {
    return null
  }
}

function save(value: Stored | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value))
    else localStorage.removeItem(KEY)
  } catch {
    /* the session then lasts until the tab closes */
  }
}

interface SessionState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User, expiresInSeconds: number) => void
  setUser: (user: User) => void
  clear: () => void
}

const initial = load()

export const useSession = create<SessionState>((set, get) => ({
  token: initial?.token ?? null,
  user: initial?.user ?? null,
  setSession: (token, user, expiresInSeconds) => {
    save({ token, user, expiresAt: Date.now() + expiresInSeconds * 1000 })
    set({ token, user })
  },
  setUser: (user) => {
    const { token } = get()
    const stored = load()
    if (token && stored) save({ ...stored, user })
    set({ user })
  },
  clear: () => {
    save(null)
    set({ token: null, user: null })
  },
}))
