import { describe, expect, it } from 'vitest'
import { viewportOf, wrapLongitude } from './viewport'

const bounds = (west: number, south: number, east: number, north: number) => ({
  getWest: () => west,
  getSouth: () => south,
  getEast: () => east,
  getNorth: () => north,
})

describe('wrapLongitude', () => {
  it('keeps ordinary values and wraps the rest into -180..180', () => {
    expect(wrapLongitude(12.5)).toBe(12.5)
    expect(wrapLongitude(190)).toBe(-170)
    expect(wrapLongitude(-190)).toBe(170)
    expect(wrapLongitude(540)).toBe(-180)
    expect(wrapLongitude(-400)).toBe(-40)
  })
})

describe('viewportOf', () => {
  it('keeps an ordinary view and rounds outward', () => {
    const v = viewportOf(bounds(6.612, 36.61, 18.511, 47.07), 5.2)
    expect(v).toEqual({ west: 6.6, south: 36.6, east: 18.55, north: 47.1, zoom: 5 })
  })

  it('wraps a view dragged past the date line, so west ends up east of east', () => {
    const v = viewportOf(bounds(170, -10, 190, 10), 4)
    expect(v.west).toBe(170)
    expect(v.east).toBe(-170)
  })

  it('asks for the whole world when the view is wider than the world', () => {
    const v = viewportOf(bounds(-290, -60, 290, 60), 1)
    expect([v.west, v.east]).toEqual([-180, 180])
  })

  it('keeps latitudes and zoom inside what the server accepts', () => {
    const v = viewportOf(bounds(0, -95, 10, 95), 30)
    expect([v.south, v.north, v.zoom]).toEqual([-90, 90, 22])
  })

  it('asks the same thing for a very small drag, so the cache can answer', () => {
    expect(viewportOf(bounds(6.601, 36.601, 18.501, 47.001), 5.1)).toEqual(viewportOf(bounds(6.604, 36.604, 18.504, 47.004), 5.15))
  })
})
