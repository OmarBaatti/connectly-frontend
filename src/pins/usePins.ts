import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import type { MapPin } from './types'
import type { Viewport } from './viewport'

/** The people to draw for what is on screen, grouped by the server. Refreshed every minute. */
export function usePins(viewport: Viewport | null) {
  return useQuery({
    queryKey: ['pins', viewport],
    enabled: viewport !== null,
    queryFn: async (): Promise<MapPin[]> => {
      const pins = await request(api.GET('/api/map/pins', { params: { query: { ...viewport! } } }))
      return (pins ?? []).map((pin) => ({
        latitude: pin.latitude ?? 0,
        longitude: pin.longitude ?? 0,
        count: pin.count ?? 0,
        user: pin.user?.id ? { id: pin.user.id, username: pin.user.username ?? '?', profileImageUrl: pin.user.profileImageUrl } : undefined,
      }))
    },
    // Keep showing the last pins while the next view loads, so they do not blink out on every drag.
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchInterval: 60_000,
  })
}
