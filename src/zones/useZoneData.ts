import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'

/** The global room and every country with the room it opens. Never changes while the app is open. */
export function useZoneData() {
  return useQuery({
    queryKey: ['zones'],
    queryFn: () => request(api.GET('/api/zones')),
    staleTime: Infinity,
  })
}

/** The regions of one country that have a polygon, each with the room it opens. */
export function useRegionRooms(countryCode: string | null) {
  return useQuery({
    queryKey: ['zones', 'regions', countryCode],
    enabled: countryCode !== null,
    queryFn: () => request(api.GET('/api/zones/countries/{code}/regions', { params: { path: { code: countryCode! } } })),
    staleTime: Infinity,
  })
}
