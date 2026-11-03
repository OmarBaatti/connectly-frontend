import type { components } from '../api/schema'

export interface Reaction {
  emoji: string
  count: number
  reactedByMe: boolean
}

export interface Author {
  id: number
  username: string
  profileImageUrl?: string
  badge?: { type: string; label: string }
}

/** A message with every field present; the generated API types mark them all optional. */
export interface ChatMessage {
  id: number
  content: string
  createdAt: string
  editedAt?: string
  author: Author
  reactions: Reaction[]
}

export const MAX_MESSAGE_LENGTH = 2000
export const MAX_REPORT_LENGTH = 500

export function toReactions(raw: { emoji?: string | null; count?: number | null; reactedByMe?: boolean | null }[] | null | undefined): Reaction[] {
  return (raw ?? []).map((r) => ({ emoji: r.emoji ?? '', count: r.count ?? 0, reactedByMe: r.reactedByMe ?? false }))
}

export function toMessage(raw: components['schemas']['MessageResponse']): ChatMessage {
  const author = raw.author
  return {
    id: raw.id ?? 0,
    content: raw.content ?? '',
    createdAt: raw.createdAt ?? new Date(0).toISOString(),
    editedAt: raw.editedAt,
    author: {
      id: author?.id ?? 0,
      username: author?.username ?? 'unknown',
      profileImageUrl: author?.profileImageUrl,
      badge: author?.badge?.label ? { type: author.badge.type ?? '', label: author.badge.label } : undefined,
    },
    reactions: toReactions(raw.reactions),
  }
}
