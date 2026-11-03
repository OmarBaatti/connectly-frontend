import type { components } from '../api/schema'

type Schemas = components['schemas']

/** What the server really sends: the generated types call a missing value `undefined`, the wire says `null`. */
type Wire<T> = T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> | null } : T

export type RoomKind = 'GLOBAL' | 'COUNTRY' | 'REGION' | 'INTEREST'

export interface DailyPoint {
  /** The day as the server writes it, `2026-11-03`. */
  date: string
  messages: number
  authors: number
}

export interface RoomRank {
  id: number
  name: string
  type: RoomKind
  messages: number
  authors: number
}

export interface CountryRank {
  code: string
  name: string
  flagUrl?: string
  users: number
  messages: number
}

export interface PersonRank {
  id: number
  username: string
  profileImageUrl?: string
  messages: number
  rooms: number
}

export interface MyStats {
  roomMessages: number
  directMessages: number
  reactionsGiven: number
  reactionsReceived: number
  friends: number
  firstMessageAt?: string
  favoriteRooms: { id: number; name: string; messages: number }[]
  reactionsReceivedByEmoji: { emoji: string; count: number }[]
}

export function toDailyPoint(raw: Wire<Schemas['DailyPoint']>): DailyPoint {
  return { date: raw.date ?? '', messages: raw.messages ?? 0, authors: raw.authors ?? 0 }
}

export function toRoomRank(raw: Wire<Schemas['RoomActivity']>): RoomRank {
  return { id: raw.id ?? 0, name: raw.name ?? '?', type: raw.type ?? 'INTEREST', messages: raw.messages ?? 0, authors: raw.authors ?? 0 }
}

export function toCountryRank(raw: Wire<Schemas['CountryStat']>): CountryRank {
  return { code: raw.code ?? '', name: raw.name ?? '?', flagUrl: raw.flagUrl ?? undefined, users: raw.users ?? 0, messages: raw.messages ?? 0 }
}

export function toPersonRank(raw: Wire<Schemas['UserActivity']>): PersonRank {
  return { id: raw.id ?? 0, username: raw.username ?? '?', profileImageUrl: raw.profileImageUrl ?? undefined, messages: raw.messages ?? 0, rooms: raw.rooms ?? 0 }
}

export function toMyStats(raw: Wire<Schemas['MyStats']> | null | undefined): MyStats {
  return {
    roomMessages: raw?.roomMessages ?? 0,
    directMessages: raw?.directMessages ?? 0,
    reactionsGiven: raw?.reactionsGiven ?? 0,
    reactionsReceived: raw?.reactionsReceived ?? 0,
    friends: raw?.friends ?? 0,
    firstMessageAt: raw?.firstMessageAt ?? undefined,
    favoriteRooms: (raw?.favoriteRooms ?? []).map((r) => ({ id: r.id ?? 0, name: r.name ?? '?', messages: r.messages ?? 0 })),
    reactionsReceivedByEmoji: (raw?.reactionsReceivedByEmoji ?? []).map((e) => ({ emoji: e.emoji ?? '', count: e.count ?? 0 })),
  }
}

/** The numbers shown above a chart. */
export interface Totals {
  messages: number
  /** The most people who wrote on a single day. */
  peakAuthors: number
  /** The day with the most messages, or undefined while there are none. */
  busiestDay?: DailyPoint
  /** Days in the period on which anything was written. */
  activeDays: number
}

export function totalsOf(points: DailyPoint[]): Totals {
  let busiest: DailyPoint | undefined
  let messages = 0
  let peak = 0
  let active = 0
  for (const p of points) {
    messages += p.messages
    peak = Math.max(peak, p.authors)
    if (p.messages > 0) active += 1
    if (p.messages > 0 && (!busiest || p.messages > busiest.messages)) busiest = p
  }
  return { messages, peakAuthors: peak, busiestDay: busiest, activeDays: active }
}

/** "1,234", or "12.3k" once a number is too wide for a tile. */
export function compact(n: number): string {
  if (n < 10_000) return n.toLocaleString('en')
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0).replace(/\.0$/, '')}k`
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}

/** The label of a room kind in a ranking. */
export const KIND_LABEL: Record<RoomKind, string> = { GLOBAL: 'Global', COUNTRY: 'Country', REGION: 'Region', INTEREST: 'Subject' }
