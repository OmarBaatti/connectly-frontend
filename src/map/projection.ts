import { create } from 'zustand'

export type Projection = 'mercator' | 'globe'

const KEY = 'connectly.projection'

function load(): Projection {
  try {
    return localStorage.getItem(KEY) === 'globe' ? 'globe' : 'mercator'
  } catch {
    return 'mercator'
  }
}

interface ProjectionState {
  projection: Projection
  set: (projection: Projection) => void
  toggle: () => void
}

/** Flat map or globe. The choice is remembered on this device. */
export const useProjection = create<ProjectionState>((set, get) => ({
  projection: load(),
  set: (projection) => {
    try {
      localStorage.setItem(KEY, projection)
    } catch {
      /* the choice then lasts until the tab closes */
    }
    set({ projection })
  },
  toggle: () => get().set(get().projection === 'globe' ? 'mercator' : 'globe'),
}))
