import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { request } from '../api/request'
import { toPerson, type PeopleScope } from './types'

export interface PeopleQuery {
  q: string
  scope: PeopleScope
  countryCode?: string
  regionCode?: string
}

const PAGE_SIZE = 20

/** The people list, a page at a time. Refreshed every 20 seconds so online status stays current. */
export function usePeople(query: PeopleQuery) {
  return useInfiniteQuery({
    queryKey: ['people', query],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      request(
        api.GET('/api/people', {
          params: {
            query: {
              q: query.q || undefined,
              scope: query.scope,
              countryCode: query.countryCode,
              regionCode: query.regionCode,
              page: pageParam,
              size: PAGE_SIZE,
            },
          },
        }),
      ),
    getNextPageParam: (last) => {
      const next = (last?.page ?? 0) + 1
      return next < (last?.totalPages ?? 0) ? next : undefined
    },
    select: (data) => ({
      people: data.pages.flatMap((page) => (page?.content ?? []).map(toPerson)),
      total: data.pages[0]?.totalElements ?? 0,
    }),
    refetchInterval: 20_000,
    staleTime: 10_000,
  })
}

/** One person's public profile, with whether they are online and how you are connected. */
export function useProfile(id: number | null) {
  return useQuery({
    queryKey: ['profile', id],
    enabled: id !== null,
    queryFn: () => request(api.GET('/api/users/{id}', { params: { path: { id: id! } } })),
    refetchInterval: 30_000,
  })
}

/** Sends a friend request, then refreshes what shows the relationship. */
export function useSendFriendRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: number) => request(api.POST('/api/friends/requests', { body: { userId } })),
    onSuccess: (_, userId) => {
      void queryClient.invalidateQueries({ queryKey: ['profile', userId] })
      void queryClient.invalidateQueries({ queryKey: ['people'] })
    },
  })
}

/** Your own two visibility settings. */
export function usePrivacy() {
  const queryClient = useQueryClient()
  const privacy = useQuery({
    queryKey: ['privacy'],
    queryFn: () => request(api.GET('/api/users/me/privacy')),
  })
  const update = useMutation({
    mutationFn: (change: { listed?: boolean; showOnline?: boolean }) => request(api.PUT('/api/users/me/privacy', { body: change })),
    onSuccess: (updated) => queryClient.setQueryData(['privacy'], updated),
  })
  return { privacy, update }
}

/** A value that follows another one after it has stopped changing for a moment (for search boxes). */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}
