import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { usePollMs } from '../live/liveStatus'
import { append, mergeLatest, prependOlder, remove, replace, withReactions } from '../chat/merge'
import { toReactions, type ChatMessage } from '../chat/types'
import { POLL_MS, type RoomChat } from '../chat/useRoomChat'
import { toDirectMessage } from './types'

const PAGE_SIZE = 30

const chatKey = (conversationId: number) => ['conversation-chat', conversationId] as const

/**
 * One private conversation, kept the same way as a room's chat: the newest page is fetched every few seconds and
 * merged into what is shown, older pages load on request. Moderators cannot delete here, so there is no such action.
 */
export function useConversationChat(conversationId: number) {
  const queryClient = useQueryClient()
  const key = chatKey(conversationId)
  const pollMs = usePollMs(POLL_MS)

  const chat = useQuery({
    queryKey: key,
    refetchInterval: pollMs,
    gcTime: 5 * 60_000,
    queryFn: async (): Promise<RoomChat> => {
      const page = await request(api.GET('/api/conversations/{conversationId}/messages', { params: { path: { conversationId }, query: { size: PAGE_SIZE } } }))
      const latest = (page?.content ?? []).map(toDirectMessage).reverse()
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
      const page = await request(api.GET('/api/conversations/{conversationId}/messages', { params: { path: { conversationId }, query: { before: cursor, size: PAGE_SIZE } } }))
      const older = (page?.content ?? []).map(toDirectMessage).reverse()
      queryClient.setQueryData<RoomChat>(key, (old) =>
        old && { messages: prependOlder(old.messages, older), olderCursor: page?.nextBefore ?? null, hasMoreOlder: page?.hasMore ?? false },
      )
    },
  })

  const refreshInbox = () => void queryClient.invalidateQueries({ queryKey: ['inbox'] })

  const post = useMutation({
    mutationFn: async ({ content, replyToId }: { content: string; replyToId?: number }) => {
      const created = await request(api.POST('/api/conversations/{conversationId}/messages', { params: { path: { conversationId } }, body: { content, replyToId } }))
      if (created) change((messages) => append(messages, toDirectMessage(created)))
    },
    onSuccess: refreshInbox,
  })

  const edit = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: number; content: string }) => {
      const updated = await request(api.PATCH('/api/conversations/{conversationId}/messages/{messageId}', { params: { path: { conversationId, messageId } }, body: { content } }))
      if (updated) change((messages) => replace(messages, toDirectMessage(updated)))
    },
    onSuccess: refreshInbox,
  })

  const deleteMessage = useMutation({
    mutationFn: async (messageId: number) => {
      await request(api.DELETE('/api/conversations/{conversationId}/messages/{messageId}', { params: { path: { conversationId, messageId } } }))
      change((messages) => remove(messages, messageId))
    },
    onSuccess: refreshInbox,
  })

  /** Adds the reaction, or takes it back when the user already gave it. */
  const react = useMutation({
    mutationFn: async ({ message, emoji }: { message: ChatMessage; emoji: string }) => {
      const given = message.reactions.some((r) => r.emoji === emoji && r.reactedByMe)
      const counts = given
        ? await request(api.DELETE('/api/conversations/{conversationId}/messages/{messageId}/reactions', { params: { path: { conversationId, messageId: message.id }, query: { emoji } } }))
        : await request(api.PUT('/api/conversations/{conversationId}/messages/{messageId}/reactions', { params: { path: { conversationId, messageId: message.id } }, body: { emoji } }))
      change((messages) => withReactions(messages, message.id, toReactions(counts)))
    },
  })

  const report = useMutation({
    mutationFn: async ({ messageId, reason }: { messageId: number; reason: string }) => {
      await request(api.POST('/api/conversations/{conversationId}/messages/{messageId}/reports', { params: { path: { conversationId, messageId } }, body: { reason } }))
    },
  })

  /** Tells the server the conversation has been opened, so its messages stop counting as unread. */
  const markRead = useMutation({
    mutationFn: () => request(api.POST('/api/conversations/{conversationId}/read', { params: { path: { conversationId } } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
      refreshInbox()
    },
  })

  return { chat, loadOlder, post, edit, deleteMessage, react, report, markRead }
}
