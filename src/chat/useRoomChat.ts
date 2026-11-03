import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { usePollMs } from '../live/liveStatus'
import { append, mergeLatest, prependOlder, remove, replace, withReactions } from './merge'
import { toMessage, toReactions, type ChatMessage } from './types'

/** What is held for one room: the messages shown (oldest first) and where the older ones continue from. */
export interface RoomChat {
  messages: ChatMessage[]
  olderCursor: number | null
  hasMoreOlder: boolean
}

const PAGE_SIZE = 30
/** How often the newest messages are fetched. Live push (WebSocket) replaces this in a later phase. */
export const POLL_MS = 4000

const chatKey = (roomId: number) => ['room-chat', roomId] as const

/** The emojis the server accepts as reactions. */
export function useAllowedReactions() {
  return useQuery({
    queryKey: ['reactions'],
    queryFn: async () => (await request(api.GET('/api/reactions'))) ?? [],
    staleTime: Infinity,
  })
}

/**
 * One room's chat. The newest page is fetched again every few seconds and merged into what is shown, so new
 * messages, edits, deletions and reactions all arrive without a separate mechanism; older pages are loaded on request.
 */
export function useRoomChat(roomId: number) {
  const queryClient = useQueryClient()
  const key = chatKey(roomId)
  const pollMs = usePollMs(POLL_MS)

  const chat = useQuery({
    queryKey: key,
    refetchInterval: pollMs,
    gcTime: 5 * 60_000,
    queryFn: async (): Promise<RoomChat> => {
      const page = await request(api.GET('/api/rooms/{roomId}/messages', { params: { path: { roomId }, query: { size: PAGE_SIZE } } }))
      const latest = (page?.content ?? []).map(toMessage).reverse()
      const previous = queryClient.getQueryData<RoomChat>(key)
      if (!previous) return { messages: latest, olderCursor: page?.nextBefore ?? null, hasMoreOlder: page?.hasMore ?? false }
      return { ...previous, messages: mergeLatest(previous.messages, latest) }
    },
  })

  const change = (update: (messages: ChatMessage[]) => ChatMessage[]) =>
    queryClient.setQueryData<RoomChat>(key, (old) => (old ? { ...old, messages: update(old.messages) } : old))

  const loadOlder = useMutation({
    mutationFn: async () => {
      const cursor = queryClient.getQueryData<RoomChat>(key)?.olderCursor
      if (cursor == null) return
      const page = await request(api.GET('/api/rooms/{roomId}/messages', { params: { path: { roomId }, query: { before: cursor, size: PAGE_SIZE } } }))
      const older = (page?.content ?? []).map(toMessage).reverse()
      queryClient.setQueryData<RoomChat>(key, (old) =>
        old && { messages: prependOlder(old.messages, older), olderCursor: page?.nextBefore ?? null, hasMoreOlder: page?.hasMore ?? false },
      )
    },
  })

  const post = useMutation({
    mutationFn: async ({ content, replyToId }: { content: string; replyToId?: number }) => {
      const created = await request(api.POST('/api/rooms/{roomId}/messages', { params: { path: { roomId } }, body: { content, replyToId } }))
      if (created) change((messages) => append(messages, toMessage(created)))
    },
  })

  const edit = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: number; content: string }) => {
      const updated = await request(api.PATCH('/api/rooms/{roomId}/messages/{messageId}', { params: { path: { roomId, messageId } }, body: { content } }))
      if (updated) change((messages) => replace(messages, toMessage(updated)))
    },
  })

  const deleteMessage = useMutation({
    mutationFn: async (messageId: number) => {
      await request(api.DELETE('/api/rooms/{roomId}/messages/{messageId}', { params: { path: { roomId, messageId } } }))
      change((messages) => remove(messages, messageId))
    },
  })

  /** Adds the reaction, or takes it back when the user already gave it. */
  const react = useMutation({
    mutationFn: async ({ message, emoji }: { message: ChatMessage; emoji: string }) => {
      const given = message.reactions.some((r) => r.emoji === emoji && r.reactedByMe)
      const counts = given
        ? await request(api.DELETE('/api/rooms/{roomId}/messages/{messageId}/reactions', { params: { path: { roomId, messageId: message.id }, query: { emoji } } }))
        : await request(api.PUT('/api/rooms/{roomId}/messages/{messageId}/reactions', { params: { path: { roomId, messageId: message.id } }, body: { emoji } }))
      change((messages) => withReactions(messages, message.id, toReactions(counts)))
    },
  })

  const report = useMutation({
    mutationFn: async ({ messageId, reason }: { messageId: number; reason: string }) => {
      await request(api.POST('/api/rooms/{roomId}/messages/{messageId}/reports', { params: { path: { roomId, messageId } }, body: { reason } }))
    },
  })

  return { chat, loadOlder, post, edit, deleteMessage, react, report }
}
