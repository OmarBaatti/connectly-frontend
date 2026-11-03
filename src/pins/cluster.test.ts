import { describe, expect, it } from 'vitest'
import { buildIndex, drawnFor, type MapPerson } from './cluster'

const person = (id: number, latitude: number, longitude: number): MapPerson => ({ id, username: `user${id}`, latitude, longitude })
const WORLD = { west: -180, south: -85, east: 180, north: 85 }

describe('grouping people on the map in the browser', () => {
  // Rome, a few streets apart, and Tokyo far away.
  const people = [person(1, 41.9, 12.5), person(2, 41.901, 12.501), person(3, 41.902, 12.502), person(4, 35.68, 139.76)]
  const index = buildIndex(people)

  it('groups close people when zoomed out and keeps far ones apart', () => {
    const drawn = drawnFor(index, { ...WORLD, zoom: 2 })

    expect(drawn).toHaveLength(2)
    expect(drawn.find((d) => d.count === 3)).toBeDefined()
    expect(drawn.find((d) => d.person?.id === 4)).toBeDefined()
  })

  it('shows everyone alone once zoomed in far enough', () => {
    const drawn = drawnFor(index, { west: 12.4, south: 41.8, east: 12.6, north: 42, zoom: 17 })

    expect(drawn.map((d) => d.person?.id).sort()).toEqual([1, 2, 3])
    expect(drawn.every((d) => d.count === 1)).toBe(true)
  })

  it('only returns what is on screen', () => {
    const drawn = drawnFor(index, { west: 130, south: 30, east: 145, north: 40, zoom: 5 })

    expect(drawn).toHaveLength(1)
    expect(drawn[0].person?.username).toBe('user4')
  })

  it('tells a group at which zoom it falls apart, so a click can zoom in just far enough', () => {
    const group = drawnFor(index, { ...WORLD, zoom: 2 }).find((d) => d.count === 3)!

    expect(group.splitsAt).toBeGreaterThan(2)
    const after = drawnFor(index, { west: 12.4, south: 41.8, east: 12.6, north: 42, zoom: group.splitsAt! })
    expect(after.length).toBeGreaterThan(1)
  })

  it('keeps the same key for a pin that did not change, and a new one when a group gains a member', () => {
    const before = drawnFor(index, { ...WORLD, zoom: 2 })
    const again = drawnFor(index, { ...WORLD, zoom: 2 })
    expect(again.map((d) => d.key).sort()).toEqual(before.map((d) => d.key).sort())

    const bigger = buildIndex([...people, person(5, 41.903, 12.503)])
    const group = drawnFor(bigger, { ...WORLD, zoom: 2 }).find((d) => d.count === 4)
    expect(group).toBeDefined()
    expect(before.some((d) => d.key === group!.key)).toBe(false)
  })

  it('handles a view that crosses the date line', () => {
    const pacific = buildIndex([person(10, -17, 179.5), person(11, -17, -179.5), person(12, 0, 0)])

    const drawn = drawnFor(pacific, { west: 170, south: -30, east: 190, north: 0, zoom: 4 })

    const total = drawn.reduce((sum, d) => sum + d.count, 0)
    expect(total).toBe(2)
  })

  it('draws nobody for an empty map', () => {
    expect(drawnFor(buildIndex([]), { ...WORLD, zoom: 3 })).toEqual([])
  })
})
