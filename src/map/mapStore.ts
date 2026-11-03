import type { Map as MapLibreMap } from 'maplibre-gl'
import { create } from 'zustand'

/** The live map, for screens that need to move it (for example "show on map" on a person's card). */
export const useMapStore = create<{ map: MapLibreMap | null; setMap: (map: MapLibreMap | null) => void }>((set) => ({
  map: null,
  setMap: (map) => set({ map }),
}))
