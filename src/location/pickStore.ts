import { create } from 'zustand'
import type { LocationMode } from './modes'

interface PickState {
  /** While set, the map is waiting for you to click where you are, and clicks do not select zones. */
  mode: LocationMode | null
  /** The place clicked, waiting for confirmation. */
  point: { latitude: number; longitude: number } | null
  start: (mode: LocationMode) => void
  choose: (point: { latitude: number; longitude: number }) => void
  cancel: () => void
}

export const usePickStore = create<PickState>((set) => ({
  mode: null,
  point: null,
  start: (mode) => set({ mode, point: null }),
  choose: (point) => set({ point }),
  cancel: () => set({ mode: null, point: null }),
}))
