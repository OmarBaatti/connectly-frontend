import { describe, expect, it } from 'vitest'
import { DAY_GLOW, NIGHT_DARKNESS, nightPixels, nightShade, subsolarPoint, sunAltitude } from './sun'

describe('subsolarPoint', () => {
  it('is over the Tropic of Cancer at the June solstice', () => {
    const sun = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    expect(sun.latitude).toBeCloseTo(23.4, 0)
    expect(Math.abs(sun.longitude)).toBeLessThan(2)
  })

  it('is over the equator at the March equinox', () => {
    expect(Math.abs(subsolarPoint(new Date('2026-03-20T14:46:00Z')).latitude)).toBeLessThan(0.3)
  })

  it('is over the Tropic of Capricorn at the December solstice', () => {
    expect(subsolarPoint(new Date('2026-12-21T12:00:00Z')).latitude).toBeCloseTo(-23.4, 0)
  })

  it('moves west by 15 degrees every hour', () => {
    const noon = subsolarPoint(new Date('2026-06-21T12:00:00Z')).longitude
    const one = subsolarPoint(new Date('2026-06-21T13:00:00Z')).longitude
    expect(noon - one).toBeCloseTo(15, 0)
  })
})

describe('sunAltitude', () => {
  const sun = { latitude: 10, longitude: 30 }

  it('is 90 straight under the sun and negative on the far side of the planet', () => {
    expect(sunAltitude(10, 30, sun)).toBeCloseTo(90, 5)
    expect(sunAltitude(-10, -150, sun)).toBeCloseTo(-90, 5)
  })

  it('is 0 a quarter of the way round', () => {
    expect(sunAltitude(0, 120, { latitude: 0, longitude: 30 })).toBeCloseTo(0, 5)
  })
})

describe('nightShade', () => {
  it('is none in daylight, full in deep night, and grows through dusk', () => {
    expect(nightShade(40)).toBe(0)
    expect(nightShade(-30)).toBeCloseTo(NIGHT_DARKNESS, 5)
    expect(nightShade(-3)).toBeGreaterThan(nightShade(0))
    expect(nightShade(-3)).toBeLessThan(nightShade(-12))
  })
})

describe('nightPixels', () => {
  const size = 64
  const sun = { latitude: 0, longitude: 0 }
  const alphaAt = (pixels: Uint8ClampedArray, x: number, y: number) => pixels[(y * size + x) * 4 + 3]

  it('is lit under the sun and dark on the opposite side', () => {
    const pixels = nightPixels(sun, size)
    expect(alphaAt(pixels, size / 2, size / 2)).toBeGreaterThan(0)
    expect(alphaAt(pixels, size / 2, size / 2)).toBeLessThanOrEqual(Math.round(DAY_GLOW * 255))
    expect(alphaAt(pixels, 0, size / 2)).toBeGreaterThan(150)
    expect(alphaAt(pixels, size - 1, size / 2)).toBeGreaterThan(150)
  })

  it('follows the sun when it moves', () => {
    const pixels = nightPixels({ latitude: 0, longitude: 90 }, size)
    // A quarter of the picture to the west is longitude -90, now on the far side from the sun.
    expect(alphaAt(pixels, size / 4, size / 2)).toBeGreaterThan(150)
    expect(alphaAt(pixels, (size * 3) / 4, size / 2)).toBeLessThanOrEqual(Math.round(DAY_GLOW * 255))
  })
})
