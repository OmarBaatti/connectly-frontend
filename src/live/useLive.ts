import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { API_BASE } from '../api/base'
import { useSession } from '../auth/session'
import { roomOf } from '../zones/selection'
import { useZoneData } from '../zones/useZoneData'
import { useZoneStore } from '../zones/zoneStore'
import { LiveClient, type LiveNotice, type LiveStatus } from './liveClient'
import { useLiveStatus } from './liveStatus'

/** The address of the socket: the API's own host, over wss when the page is served over https. */
export function socketUrl(base: string = API_BASE): string {
  const url = new URL('/ws', base)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

/** What a notice makes stale. Everything is refetched through the normal endpoints, so permissions stay where they were. */
export function applyNotice(queryClient: QueryClient, notice: LiveNotice) {
  const refresh = (...keys: string[]) => {
    for (const key of keys) void queryClient.invalidateQueries({ queryKey: [key] })
  }
  switch (notice.type) {
    case 'room':
      void queryClient.invalidateQueries({ queryKey: ['room-chat', notice.roomId] })
      break
    case 'conversation':
      void queryClient.invalidateQueries({ queryKey: ['conversation-chat', notice.conversationId] })
      refresh('inbox', 'notifications')
      break
    case 'notifications':
      refresh('notifications', 'inbox', 'friends', 'friend-requests', 'people', 'profile')
      break
  }
}

/**
 * Keeps the live connection for as long as someone is logged in and tells the server which chat is open. Render it
 * once, high in the tree; it draws nothing.
 */
export function useLive() {
  const token = useSession((s) => s.token)
  const queryClient = useQueryClient()
  const setStatus = useLiveStatus((s) => s.set)
  const selection = useZoneStore((s) => s.selection)
  const globalRoomId = useZoneData().data?.globalRoomId
  const room = roomOf(selection, globalRoomId) ?? null
  const client = useRef<LiveClient | null>(null)
  const loggedIn = token !== null

  useEffect(() => {
    if (!loggedIn) return
    const live = new LiveClient({
      url: socketUrl(),
      getToken: () => useSession.getState().token,
      onNotice: (notice) => applyNotice(queryClient, notice),
      onStatus: (status: LiveStatus) => setStatus(status),
    })
    client.current = live
    live.start()
    return () => {
      live.stop()
      client.current = null
    }
  }, [loggedIn, queryClient, setStatus])

  useEffect(() => {
    client.current?.watch(room)
  }, [room, loggedIn])
}
