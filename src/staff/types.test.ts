import { describe, expect, it } from 'vitest'
import adminStats from './fixtures/admin-stats.json'
import bans from './fixtures/bans.json'
import modStats from './fixtures/mod-stats.json'
import mutes from './fixtures/mutes.json'
import reportsDismissed from './fixtures/reports-dismissed.json'
import reportsOpen from './fixtures/reports-open.json'
import users from './fixtures/users.json'
import usersSanctioned from './fixtures/users-sanctioned.json'
import { isStaff, toAdminOverview, toBan, toModOverview, toMute, toPaged, toReport, toStaffUser } from './types'

/** A JSON import types the enums as plain strings; the server only ever sends the real values. */
const as = <T>(raw: unknown) => raw as T

/** These run on responses captured from the real backend, where every missing value is a JSON null. */
describe('staff types with real backend responses', () => {
  it('reads an open report with nothing handled yet', () => {
    const [report] = toPaged(as<Parameters<typeof toPaged>[0]>(reportsOpen), (r) => toReport(as(r))).items
    expect(report.status).toBe('OPEN')
    expect(report.handledBy).toBeUndefined()
    expect(report.handledAt).toBeUndefined()
    expect(report.message.sender.profileImageUrl).toBeUndefined()
    expect(report.message.content).not.toBe('')
  })

  it('reads a dismissed report with who handled it', () => {
    const page = toPaged(as<Parameters<typeof toPaged>[0]>(reportsDismissed), (r) => toReport(as(r)))
    expect(page.items.every((r) => r.status === 'DISMISSED')).toBe(true)
    expect(page.items[0].handledBy?.username).toBeTruthy()
    expect(page.total).toBe(reportsDismissed.totalElements)
  })

  it('keeps the paging numbers', () => {
    const page = toPaged(as<Parameters<typeof toPaged>[0]>(reportsOpen), (r) => toReport(as(r)))
    expect(page).toMatchObject({ page: 0, totalPages: reportsOpen.totalPages, total: reportsOpen.totalElements })
    expect(toPaged(undefined, toReport)).toEqual({ items: [], page: 0, totalPages: 0, total: 0 })
  })

  it('reads a person with no sanction, and one who is muted', () => {
    expect(toStaffUser(as(users.content[0]))).toMatchObject({ banned: false, mutedUntil: undefined, role: 'USER' })
    expect(toStaffUser(as(usersSanctioned.content[0])).mutedUntil).toBe(usersSanctioned.content[0].mutedUntil)
  })

  it('reads a mute and a ban that are still running', () => {
    const mute = toMute(mutes.content[0])
    expect(mute).toMatchObject({ active: true, reason: 'Cooling off' })
    expect(mute.user.profileImageUrl).toBeUndefined()
    const ban = toBan(bans.content[0])
    expect(ban).toMatchObject({ active: true, liftedAt: undefined, reason: 'Spam' })
  })

  it('reads the moderation overview', () => {
    const o = toModOverview(modStats)
    expect(o.openReports).toBe(modStats.openReports)
    expect(o.mostReportedUsers[0].username).toBe(modStats.mostReportedUsers[0].username)
    expect(o.workloadLast30Days.length).toBe(modStats.workloadLast30Days.length)
  })

  it('treats a missing overview as zeros', () => {
    expect(toModOverview(undefined)).toMatchObject({ openReports: 0, averageResolutionHours: undefined, mostReportedUsers: [] })
    expect(toAdminOverview(undefined)).toMatchObject({ totalUsers: 0, usersByRole: {}, newUsersPerDay: [] })
  })

  it('reads the platform overview, with its daily series and the role counts', () => {
    const o = toAdminOverview(adminStats)
    expect(o.totalUsers).toBe(adminStats.totalUsers)
    expect(o.usersByRole).toEqual(adminStats.usersByRole)
    expect(o.messagesPerDay).toHaveLength(adminStats.messagesPerDay.length)
    expect(o.newUsersPerDay[0]).toEqual({ date: adminStats.newUsersPerDay[0].date, count: adminStats.newUsersPerDay[0].count })
  })
})

describe('isStaff', () => {
  it('is true for moderators and admins only', () => {
    expect(isStaff('MODERATOR')).toBe(true)
    expect(isStaff('ADMIN')).toBe(true)
    expect(isStaff('USER')).toBe(false)
    expect(isStaff(undefined)).toBe(false)
  })
})
