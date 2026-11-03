import type { ChatMessage, Reaction } from './types'

/** All lists here are oldest first, as they are shown. */

/**
 * Combines what the chat already holds with the newest page just fetched. The newest page is the truth for the
 * range it covers (so edits, deletions and reactions show up); older messages that are no longer in it stay as
 * they were, and so do messages newer than it (one the user just sent, before the poll could see it).
 */
export function mergeLatest(known: ChatMessage[], latest: ChatMessage[]): ChatMessage[] {
  if (latest.length === 0) return []
  const first = latest[0].id
  const last = latest[latest.length - 1].id
  return [...known.filter((m) => m.id < first), ...latest, ...known.filter((m) => m.id > last)]
}

/** Adds an older page in front of what is shown. */
export function prependOlder(known: ChatMessage[], older: ChatMessage[]): ChatMessage[] {
  const have = new Set(known.map((m) => m.id))
  return [...older.filter((m) => !have.has(m.id)), ...known]
}

/** Adds a message just posted, unless the poll already brought it. */
export function append(known: ChatMessage[], message: ChatMessage): ChatMessage[] {
  return known.some((m) => m.id === message.id) ? known : [...known, message]
}

export function replace(known: ChatMessage[], message: ChatMessage): ChatMessage[] {
  return known.map((m) => (m.id === message.id ? message : m))
}

export function remove(known: ChatMessage[], id: number): ChatMessage[] {
  return known.filter((m) => m.id !== id)
}

export function withReactions(known: ChatMessage[], id: number, reactions: Reaction[]): ChatMessage[] {
  return known.map((m) => (m.id === id ? { ...m, reactions } : m))
}
