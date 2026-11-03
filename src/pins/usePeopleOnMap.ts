import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useMemo } from 'react'
import { api } from '../api/client'
import { request } from '../api/request'
import { buildIndex, type MapPerson } from './cluster'

/** Moving or zooming the map asks the server again only if the last answer is older than this. */
export const MIN_REFRESH_MS = 15_000

const KEY = ['map-people'] as const

/**
 * Everyone on the map, fetched once and grouped in the browser, so panning and zooming never wait for the network.
 * The answer is refreshed when the map moves, but at most every 15 seconds.
 */
export function usePeopleOnMap(map: MapLibreMap | null) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: KEY,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<MapPerson[]> => {
      const people = await request(api.GET('/api/map/people'))
      return (people ?? []).map((p) => ({
        id: p.id ?? 0,
        username: p.username ?? '?',
        profileImageUrl: p.profileImageUrl ?? undefined,
        latitude: p.latitude ?? 0,
        longitude: p.longitude ?? 0,
      }))
    },
  })

  useEffect(() => {
    if (!map) return
    const refreshIfOld = () => {
      const state = queryClient.getQueryState(KEY)
      if (state?.fetchStatus === 'fetching') return
      if (Date.now() - (state?.dataUpdatedAt ?? 0) >= MIN_REFRESH_MS) void queryClient.invalidateQueries({ queryKey: KEY })
    }
    map.on('moveend', refreshIfOld)
    return () => {
      map.off('moveend', refreshIfOld)
    }
  }, [map, queryClient])

  // Rebuilt only when the people change, not on every pan.
  const index = useMemo(() => (query.data ? buildIndex(query.data) : null), [query.data])
  return { index, loaded: query.data !== undefined }
}
