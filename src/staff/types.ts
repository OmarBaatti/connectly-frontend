import type { components } from '../api/schema'
import { toContact, type Contact } from '../social/types'

type Schemas = components['schemas']

/** What the server really sends: the generated types call a missing value `undefined`, the wire says `null`. */
type Wire<T> = T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> | null } : T

export type Role = 'USER' | 'MODERATOR' | 'ADMIN'
export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED'

export interface Paged<T> {
  items: T[]
  page: number
  totalPages: number
  total: number
}

/** The server's page wrapper, with every list reduced to what the screens use. */
export function toPaged<R, T>(raw: Wire<{ content?: R[]; page?: number; totalPages?: number; totalElements?: number }> | null | undefined, convert: (row: R) => T): Paged<T> {
  return {
    items: ((raw?.content ?? []) as R[]).map(convert),
    page: raw?.page ?? 0,
    totalPages: raw?.totalPages ?? 0,
    total: raw?.totalElements ?? 0,
  }
}

export interface Report {
  id: number
  status: ReportStatus
  reason: string
  createdAt: string
  reporter: Contact
  message: {
    id: number
    kind: 'ROOM' | 'DIRECT'
    content: string
    createdAt: string
    deleted: boolean
    sender: Contact
  }
  /** How many reports concern this same message. */
  reportsOnMessage: number
  handledBy?: Contact
  handledAt?: string
}

export interface StaffUser {
  id: number
  username: string
  role: Role
  registeredAt: string
  banned: boolean
  mutedUntil?: string
  openReports: number
}

export interface Mute {
  id: number
  user: Contact
  mutedBy: Contact
  reason?: string
  createdAt: string
  expiresAt: string
  active: boolean
}

export interface Ban {
  id: number
  user: Contact
  bannedBy: Contact
  reason?: string
  createdAt: string
  liftedAt?: string
  active: boolean
}

export interface ModOverview {
  openReports: number
  oldestOpenReportAt?: string
  reportsOpenedLast7Days: number
  reportsClosedLast7Days: number
  averageResolutionHours?: number
  activeMutes: number
  activeBans: number
  mutesLast7Days: number
  bansLast7Days: number
  mostReportedUsers: { id: number; username: string; openReports: number }[]
  workloadLast30Days: { id: number; username: string; reportsClosed: number }[]
}

export interface Day {
  date: string
  count: number
}

export interface AdminOverview {
  totalUsers: number
  newUsersLast7Days: number
  newUsersLast30Days: number
  usersByRole: Record<string, number>
  usersByLocationMode: Record<string, number>
  bannedUsers: number
  roomMessages: number
  directMessages: number
  messagesLast24Hours: number
  messagesLast7Days: number
  reactions: number
  friendships: number
  conversations: number
  rooms: number
  roomsWithMessages: number
  newUsersPerDay: Day[]
  messagesPerDay: Day[]
}

export function toReport(raw: Wire<Schemas['ReportDetailResponse']>): Report {
  const m = raw.message
  return {
    id: raw.id ?? 0,
    status: raw.status ?? 'OPEN',
    reason: raw.reason ?? '',
    createdAt: raw.createdAt ?? '',
    reporter: toContact(raw.reporter),
    message: {
      id: m?.id ?? 0,
      kind: m?.kind ?? 'ROOM',
      content: m?.content ?? '',
      createdAt: m?.createdAt ?? '',
      deleted: m?.deleted ?? false,
      sender: toContact(m?.sender),
    },
    reportsOnMessage: raw.reportsOnMessage ?? 1,
    handledBy: raw.handledBy ? toContact(raw.handledBy) : undefined,
    handledAt: raw.handledAt ?? undefined,
  }
}

export function toStaffUser(raw: Wire<Schemas['ModUserView']>): StaffUser {
  return {
    id: raw.id ?? 0,
    username: raw.username ?? '?',
    role: raw.role ?? 'USER',
    registeredAt: raw.registeredAt ?? '',
    banned: raw.banned ?? false,
    mutedUntil: raw.mutedUntil ?? undefined,
    openReports: raw.openReports ?? 0,
  }
}

export function toMute(raw: Wire<Schemas['MuteResponse']>): Mute {
  return {
    id: raw.id ?? 0,
    user: toContact(raw.user),
    mutedBy: toContact(raw.mutedBy),
    reason: raw.reason ?? undefined,
    createdAt: raw.createdAt ?? '',
    expiresAt: raw.expiresAt ?? '',
    active: raw.active ?? false,
  }
}

export function toBan(raw: Wire<Schemas['BanResponse']>): Ban {
  return {
    id: raw.id ?? 0,
    user: toContact(raw.user),
    bannedBy: toContact(raw.bannedBy),
    reason: raw.reason ?? undefined,
    createdAt: raw.createdAt ?? '',
    liftedAt: raw.liftedAt ?? undefined,
    active: raw.active ?? false,
  }
}

export function toModOverview(raw: Wire<Schemas['ModerationOverview']> | null | undefined): ModOverview {
  return {
    openReports: raw?.openReports ?? 0,
    oldestOpenReportAt: raw?.oldestOpenReportAt ?? undefined,
    reportsOpenedLast7Days: raw?.reportsOpenedLast7Days ?? 0,
    reportsClosedLast7Days: raw?.reportsClosedLast7Days ?? 0,
    averageResolutionHours: raw?.averageResolutionHours ?? undefined,
    activeMutes: raw?.activeMutes ?? 0,
    activeBans: raw?.activeBans ?? 0,
    mutesLast7Days: raw?.mutesLast7Days ?? 0,
    bansLast7Days: raw?.bansLast7Days ?? 0,
    mostReportedUsers: (raw?.mostReportedUsers ?? []).map((u) => ({ id: u.id ?? 0, username: u.username ?? '?', openReports: u.openReports ?? 0 })),
    workloadLast30Days: (raw?.workloadLast30Days ?? []).map((u) => ({ id: u.id ?? 0, username: u.username ?? '?', reportsClosed: u.reportsClosed ?? 0 })),
  }
}

const numbers = (raw: Record<string, number | null> | null | undefined): Record<string, number> =>
  Object.fromEntries(Object.entries(raw ?? {}).map(([key, value]) => [key, value ?? 0]))

export function toAdminOverview(raw: Wire<Schemas['AdminOverview']> | null | undefined): AdminOverview {
  const days = (rows: { date?: string | null; count?: number | null }[] | null | undefined): Day[] => (rows ?? []).map((d) => ({ date: d.date ?? '', count: d.count ?? 0 }))
  return {
    totalUsers: raw?.totalUsers ?? 0,
    newUsersLast7Days: raw?.newUsersLast7Days ?? 0,
    newUsersLast30Days: raw?.newUsersLast30Days ?? 0,
    usersByRole: numbers(raw?.usersByRole),
    usersByLocationMode: numbers(raw?.usersByLocationMode),
    bannedUsers: raw?.bannedUsers ?? 0,
    roomMessages: raw?.roomMessages ?? 0,
    directMessages: raw?.directMessages ?? 0,
    messagesLast24Hours: raw?.messagesLast24Hours ?? 0,
    messagesLast7Days: raw?.messagesLast7Days ?? 0,
    reactions: raw?.reactions ?? 0,
    friendships: raw?.friendships ?? 0,
    conversations: raw?.conversations ?? 0,
    rooms: raw?.rooms ?? 0,
    roomsWithMessages: raw?.roomsWithMessages ?? 0,
    newUsersPerDay: days(raw?.newUsersPerDay),
    messagesPerDay: days(raw?.messagesPerDay),
  }
}

/** The mute lengths offered, in minutes. The server accepts up to 30 days. */
export const MUTE_LENGTHS: { minutes: number; label: string }[] = [
  { minutes: 10, label: '10 minutes' },
  { minutes: 60, label: '1 hour' },
  { minutes: 24 * 60, label: '1 day' },
  { minutes: 7 * 24 * 60, label: '7 days' },
  { minutes: 30 * 24 * 60, label: '30 days' },
]

export const isStaff = (role: string | undefined) => role === 'MODERATOR' || role === 'ADMIN'
