import type { components } from '../api/schema'
import type { ChatMessage } from '../chat/types'
import { toReactions, toReply } from '../chat/types'

type Schemas = components['schemas']

/** What the server really sends: the generated types call a missing value `undefined`, the wire says `null`. */
type Wire<T> = T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> | null } : T

/** Someone you talk to or are connected with. */
export interface Contact {
  id: number
  username: string
  profileImageUrl?: string
}

export interface Conversation {
  id: number
  with: Contact
  lastMessage?: { content: string; createdAt: string; fromMe: boolean }
  lastActivityAt: string
  unreadCount: number
}

export interface FriendRequest {
  id: number
  user: Contact
  direction: 'INCOMING' | 'OUTGOING'
  createdAt: string
}

export interface Friend {
  user: Contact
  since: string
}

/** What the bell shows. */
export interface Summary {
  unreadMessages: number
  unreadConversations: number
  incomingFriendRequests: number
  mutedUntil?: string
}

export const EMPTY_SUMMARY: Summary = { unreadMessages: 0, unreadConversations: 0, incomingFriendRequests: 0 }

/** The server writes a missing value as JSON null; here it is always `undefined`, so one check is enough. */
export function toContact(raw: Wire<Schemas['UserSummary']> | null | undefined): Contact {
  return { id: raw?.id ?? 0, username: raw?.username ?? '?', profileImageUrl: raw?.profileImageUrl ?? undefined }
}

export function toConversation(raw: Wire<Schemas['ConversationResponse']>): Conversation {
  const last = raw.lastMessage
  return {
    id: raw.id ?? 0,
    with: toContact(raw.with),
    lastMessage: last ? { content: last.content ?? '', createdAt: last.createdAt ?? '', fromMe: last.fromMe ?? false } : undefined,
    lastActivityAt: raw.lastActivityAt ?? '',
    unreadCount: raw.unreadCount ?? 0,
  }
}

export function toFriendRequest(raw: Wire<Schemas['FriendRequestResponse']>): FriendRequest {
  return {
    id: raw.id ?? 0,
    user: toContact(raw.user),
    direction: raw.direction ?? 'INCOMING',
    createdAt: raw.createdAt ?? '',
  }
}

export function toFriend(raw: Wire<Schemas['FriendResponse']>): Friend {
  return { user: toContact(raw.user), since: raw.since ?? '' }
}

export function toSummary(raw: Wire<Schemas['NotificationSummary']> | null | undefined): Summary {
  if (!raw) return EMPTY_SUMMARY
  return {
    unreadMessages: raw.unreadMessages ?? 0,
    unreadConversations: raw.unreadConversations ?? 0,
    incomingFriendRequests: raw.incomingFriendRequests ?? 0,
    mutedUntil: raw.mutedUntil ?? undefined,
  }
}

/** A private message in the shape the shared message list shows: the sender is the author, and there are no badges. */
export function toDirectMessage(raw: Wire<Schemas['DirectMessageResponse']>): ChatMessage {
  const sender = toContact(raw.sender)
  return {
    id: raw.id ?? 0,
    content: raw.content ?? '',
    createdAt: raw.createdAt ?? new Date(0).toISOString(),
    editedAt: raw.editedAt ?? undefined,
    author: sender,
    reactions: toReactions(raw.reactions),
    replyTo: toReply(raw.replyTo),
  }
}

/** The number on the bell: things that wait for you. */
export const badgeCount = (s: Summary) => s.unreadMessages + s.incomingFriendRequests

/** "99+" instead of a number too wide for the badge. */
export const badgeText = (n: number) => (n > 99 ? '99+' : String(n))
