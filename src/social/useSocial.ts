import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { usePollMs } from '../live/liveStatus'
import { useSocialUi } from './socialUi'
import { toConversation, toFriend, toFriendRequest, toSummary } from './types'

/** How often the bell and the lists are asked again. Live push (WebSocket) replaces this in a later phase. */
export const NOTIFICATION_POLL_MS = 10_000

const LIST_SIZE = 50

/** What waits for you: unread messages, friend requests, a mute. Asked every few seconds while the map is open. */
export function useNotifications({ enabled = true }: { enabled?: boolean } = {}) {
  const pollMs = usePollMs(NOTIFICATION_POLL_MS)
  return useQuery({
    queryKey: ['notifications'],
    enabled,
    queryFn: () => request(api.GET('/api/notifications/summary')),
    select: toSummary,
    refetchInterval: pollMs,
    staleTime: 5_000,
  })
}

/** Your private conversations, most recently active first. */
export function useInbox(enabled = true) {
  const pollMs = usePollMs(8_000)
  return useQuery({
    queryKey: ['inbox'],
    enabled,
    queryFn: () => request(api.GET('/api/conversations', { params: { query: { size: LIST_SIZE } } })),
    select: (page) => (page?.content ?? []).map(toConversation),
    refetchInterval: pollMs,
  })
}

export function useFriends(enabled = true) {
  const pollMs = usePollMs(30_000)
  return useQuery({
    queryKey: ['friends'],
    enabled,
    queryFn: () => request(api.GET('/api/friends', { params: { query: { size: LIST_SIZE } } })),
    select: (page) => (page?.content ?? []).map(toFriend),
    refetchInterval: pollMs,
  })
}

export function useFriendRequests(direction: 'INCOMING' | 'OUTGOING', enabled = true) {
  const pollMs = usePollMs(15_000)
  return useQuery({
    queryKey: ['friend-requests', direction],
    enabled,
    queryFn: () => request(api.GET('/api/friends/requests', { params: { query: { direction, size: LIST_SIZE } } })),
    select: (page) => (page?.content ?? []).map(toFriendRequest),
    refetchInterval: pollMs,
  })
}

/** Everything a change in who you are connected to can alter. */
function useRefreshConnections() {
  const queryClient = useQueryClient()
  return () => {
    for (const key of ['friends', 'friend-requests', 'notifications', 'people', 'profile']) {
      void queryClient.invalidateQueries({ queryKey: [key] })
    }
  }
}

export function useAcceptRequest() {
  const refresh = useRefreshConnections()
  return useMutation({
    mutationFn: (requestId: number) => request(api.POST('/api/friends/requests/{requestId}/accept', { params: { path: { requestId } } })),
    onSuccess: refresh,
  })
}

/** Declines a request you received, or takes back one you sent: the server treats both as removing it. */
export function useDropRequest() {
  const refresh = useRefreshConnections()
  return useMutation({
    mutationFn: (requestId: number) => request(api.DELETE('/api/friends/requests/{requestId}', { params: { path: { requestId } } })),
    onSuccess: refresh,
  })
}

export function useUnfriend() {
  const refresh = useRefreshConnections()
  return useMutation({
    mutationFn: (userId: number) => request(api.DELETE('/api/friends/{userId}', { params: { path: { userId } } })),
    onSuccess: refresh,
  })
}

/** Opens (creating it the first time) the conversation with someone and shows it in the panel. */
export function useStartConversation() {
  const open = useSocialUi((s) => s.openConversation)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (userId: number) => {
      const opened = await request(api.POST('/api/conversations', { body: { userId } }))
      if (!opened) throw new Error('The conversation could not be opened.')
      return toConversation(opened)
    },
    onSuccess: (conversation) => {
      void queryClient.invalidateQueries({ queryKey: ['inbox'] })
      open({ id: conversation.id, with: conversation.with })
    },
  })
}
