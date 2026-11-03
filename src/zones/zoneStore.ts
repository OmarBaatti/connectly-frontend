import { create } from 'zustand'
import { NO_SELECTION, type Selection } from './selection'

interface ZoneState {
  /** Which chat is open: nothing, the global chat, a country, or a region. */
  selection: Selection
  /** Name of the zone under the pointer, shown as a label. */
  hover: string | null
  /** The country whose regions are drawn: the one you are zoomed into, or the selected one. */
  activeCountry: string | null
  select: (selection: Selection) => void
  setHover: (name: string | null) => void
  setActiveCountry: (code: string | null) => void
}

export const useZoneStore = create<ZoneState>((set) => ({
  selection: NO_SELECTION,
  hover: null,
  activeCountry: null,
  select: (selection) => set({ selection }),
  setHover: (hover) => set({ hover }),
  setActiveCountry: (activeCountry) => set({ activeCountry }),
}))
