import { describe, expect, it } from 'vitest'
import activity from './fixtures/activity.json'
import countries from './fixtures/countries.json'
import me from './fixtures/me.json'
import peopleTop from './fixtures/people-top.json'
import roomsTop from './fixtures/rooms-top.json'
import { compact, toCountryRank, toDailyPoint, toMyStats, toPersonRank, toRoomRank, totalsOf } from './types'

/** These run on responses captured from the real backend, where every missing value is a JSON null. */
describe('statistics types with real backend responses', () => {
  it('reads a week of daily points, quiet days included', () => {
    const points = activity.map(toDailyPoint)
    expect(points).toHaveLength(7)
    expect(points[0]).toEqual({ date: activity[0].date, messages: activity[0].messages, authors: activity[0].authors })
  })

  it('reads the room ranking', () => {
    const [top] = roomsTop.map((r) => toRoomRank(r as Parameters<typeof toRoomRank>[0]))
    expect(top).toMatchObject({ id: 1, name: 'Global', type: 'GLOBAL' })
    expect(top.messages).toBeGreaterThan(0)
  })

  it('reads countries and a missing flag as undefined', () => {
    const [first] = countries.map(toCountryRank)
    expect(first.code).toBe(countries[0].code)
    expect(toCountryRank({ code: 'QX', name: 'Nowhere', flagUrl: null, users: null, messages: null })).toEqual({ code: 'QX', name: 'Nowhere', flagUrl: undefined, users: 0, messages: 0 })
  })

  it('reads the most active people', () => {
    for (const person of peopleTop.map(toPersonRank)) {
      expect(person.profileImageUrl === undefined || typeof person.profileImageUrl === 'string').toBe(true)
      expect(person.messages).toBeGreaterThan(0)
    }
  })

  it('reads my numbers', () => {
    const mine = toMyStats(me)
    expect(mine.roomMessages).toBe(3)
    expect(mine.favoriteRooms).toEqual([{ id: 1, name: 'Global', messages: 3 }])
    expect(mine.reactionsReceivedByEmoji).toEqual([])
    expect(mine.firstMessageAt).toBe(me.firstMessageAt)
  })

  it('treats a missing answer as zeros', () => {
    expect(toMyStats(undefined)).toMatchObject({ roomMessages: 0, friends: 0, favoriteRooms: [], firstMessageAt: undefined })
  })
})

describe('totalsOf', () => {
  const day = (date: string, messages: number, authors: number) => ({ date, messages, authors })

  it('adds up messages and finds the busiest day and the peak of writers', () => {
    const totals = totalsOf([day('2026-11-01', 3, 2), day('2026-11-02', 0, 0), day('2026-11-03', 9, 4)])
    expect(totals).toEqual({ messages: 12, peakAuthors: 4, busiestDay: day('2026-11-03', 9, 4), activeDays: 2 })
  })

  it('adds up a captured week', () => {
    const total = activity.reduce((sum, d) => sum + d.messages, 0)
    expect(totalsOf(activity.map(toDailyPoint)).messages).toBe(total)
  })

  it('has no busiest day when nothing was written', () => {
    expect(totalsOf(activity.map((d) => toDailyPoint({ ...d, messages: 0, authors: 0 }))).busiestDay).toBeUndefined()
    expect(totalsOf([])).toEqual({ messages: 0, peakAuthors: 0, busiestDay: undefined, activeDays: 0 })
  })
})

describe('compact', () => {
  it('keeps small numbers whole and shortens big ones', () => {
    expect(compact(0)).toBe('0')
    expect(compact(9_999)).toBe('9,999')
    expect(compact(12_345)).toBe('12.3k')
    expect(compact(120_000)).toBe('120k')
    expect(compact(10_000)).toBe('10k')
    expect(compact(2_500_000)).toBe('2.5M')
  })
})
