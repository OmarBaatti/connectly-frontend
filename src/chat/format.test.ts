import { describe, expect, it } from 'vitest'
import { dayKey, dayLabel, localizeTimes } from './format'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString()

describe('dayLabel', () => {
  const now = new Date(2026, 10, 3, 15)

  it('names today and yesterday', () => {
    expect(dayLabel(at(2026, 11, 3, 1), now)).toBe('Today')
    expect(dayLabel(at(2026, 11, 2, 23), now)).toBe('Yesterday')
  })

  it('gives the date for older days', () => {
    expect(dayLabel(at(2026, 10, 30), now)).toMatch(/October.*30|30.*October/)
  })
})

describe('dayKey', () => {
  it('is the same for two times on one day and different across days', () => {
    expect(dayKey(at(2026, 11, 3, 1))).toBe(dayKey(at(2026, 11, 3, 23)))
    expect(dayKey(at(2026, 11, 3))).not.toBe(dayKey(at(2026, 11, 4)))
  })
})

describe('localizeTimes', () => {
  it('replaces a UTC time in a server message', () => {
    const text = localizeTimes('You are muted until 2026-11-03T12:00:00Z')
    expect(text).not.toContain('T12:00:00Z')
    expect(text.startsWith('You are muted until ')).toBe(true)
  })

  it('leaves other text alone', () => {
    expect(localizeTimes('Too many requests')).toBe('Too many requests')
  })
})
