import type { components } from '../api/schema'

/** A subject (an interest category) with its icon and the chat room it opens. */
export interface Subject {
  id: number
  name: string
  description?: string
  /** The default icon, used when there is no image. */
  emoji?: string
  /** The icon an admin uploaded. */
  imageUrl?: string
  roomId: number
}

/** What a subject needs to be selected on the map: where its chat is, and how to label it. */
export type SubjectRef = Pick<Subject, 'id' | 'name' | 'roomId' | 'emoji' | 'imageUrl'>

/**
 * The server writes a missing value as JSON null; here it is `undefined`. A subject without a chat room cannot be
 * opened, so it is left out rather than shown as a dead button.
 */
export function toSubject(raw: components['schemas']['CategoryResponse']): Subject | null {
  if (raw.id == null || raw.roomId == null || !raw.name) return null
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? undefined,
    emoji: raw.emoji ?? undefined,
    imageUrl: raw.imageUrl ?? undefined,
    roomId: raw.roomId,
  }
}

export const MAX_EMOJI_LENGTH = 16
