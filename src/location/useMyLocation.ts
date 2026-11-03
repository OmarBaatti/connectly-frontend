import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import type { LocationMode } from './modes'

const KEY = ['my-location']

/** Your own location settings: the mode, the place it resolved to, and the shifted point others see. */
export function useMyLocation() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => request(api.GET('/api/users/me/location')),
    staleTime: 60_000,
  })
}

export interface LocationChange {
  mode: LocationMode
  latitude?: number
  longitude?: number
}

/** Sets the mode and, when given, a new position. The server limits position changes to one a day. */
export function useUpdateLocation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: LocationChange) => request(api.PUT('/api/users/me/location', { body: change })),
    onSuccess: (updated) => {
      queryClient.setQueryData(KEY, updated)
      void queryClient.invalidateQueries({ queryKey: ['pins'] })
    },
  })
}

/** Forgets the position and the place; the mode goes back to anonymous. */
export function useClearLocation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => request(api.DELETE('/api/users/me/location')),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KEY })
      void queryClient.invalidateQueries({ queryKey: ['pins'] })
    },
  })
}

/** The browser's position, as a promise; refusals become messages fit for the screen. */
export function currentPosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot tell where you are. Pick a place on the map instead.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? 'Your browser blocked location access. You can pick a place on the map instead.'
              : 'Your position could not be found. You can pick a place on the map instead.',
          ),
        ),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    )
  })
}
