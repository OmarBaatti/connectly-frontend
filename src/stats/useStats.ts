import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { toCountryRank, toDailyPoint, toMyStats, toPersonRank, toRoomRank, type RoomKind } from './types'

/** Statistics change slowly and nobody watches them tick: ask again after a minute, and when the tab is reopened. */
const STALE_MS = 60_000

export type Period = 7 | 30 | 90

/** One room's messages and writers per day. Days with nothing are present with zeros. */
export function useRoomActivity(roomId: number | undefined, days: Period) {
  return useQuery({
    queryKey: ['stats', 'room', roomId, days],
    enabled: roomId !== undefined,
    staleTime: STALE_MS,
    queryFn: () => request(api.GET('/api/stats/rooms/{roomId}/activity', { params: { path: { roomId: roomId! }, query: { days } } })),
    select: (points) => (points ?? []).map(toDailyPoint),
  })
}

/** Community size and message volume per country. */
export function useCountryStats(limit = 10) {
  return useQuery({
    queryKey: ['stats', 'countries', limit],
    staleTime: STALE_MS,
    queryFn: () => request(api.GET('/api/stats/countries', { params: { query: { limit } } })),
    select: (rows) => (rows ?? []).map(toCountryRank),
  })
}

export function useTopRooms(days: Period, type?: RoomKind, limit = 8) {
  return useQuery({
    queryKey: ['stats', 'rooms', days, type ?? 'ALL', limit],
    staleTime: STALE_MS,
    queryFn: () => request(api.GET('/api/stats/rooms/top', { params: { query: { days, type, limit } } })),
    select: (rows) => (rows ?? []).map(toRoomRank),
  })
}

export function useTopPeople(days: Period, limit = 8) {
  return useQuery({
    queryKey: ['stats', 'people', days, limit],
    staleTime: STALE_MS,
    queryFn: () => request(api.GET('/api/stats/users/top', { params: { query: { days, limit } } })),
    select: (rows) => (rows ?? []).map(toPersonRank),
  })
}

/** The caller's own numbers. */
export function useMyStats() {
  return useQuery({
    queryKey: ['stats', 'me'],
    staleTime: STALE_MS,
    queryFn: () => request(api.GET('/api/stats/me')),
    select: toMyStats,
  })
}
