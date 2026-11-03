import { describe, expect, it } from 'vitest'
import { focusBox } from './geo'

const square = (west: number, south: number, east: number, north: number) => [[west, south], [east, south], [east, north], [west, north], [west, south]]
const multi = (...rings: number[][][]) => ({ type: 'MultiPolygon' as const, coordinates: rings.map((ring) => [ring]) })

describe('focusBox', () => {
  it('boxes a single polygon', () => {
    expect(focusBox({ type: 'Polygon', coordinates: [square(10, 40, 20, 50)] })).toEqual([10, 40, 20, 50])
  })

  it('ignores small far-away islands', () => {
    expect(focusBox(multi(square(-170, 60, -169, 61), square(0, 0, 30, 20)))).toEqual([0, 0, 30, 20])
  })

  it('ignores a big piece that lies far away, like an overseas region', () => {
    expect(focusBox(multi(square(-5, 42, 8, 51), square(-54, 2, -51, 6)))).toEqual([-5, 42, 8, 51])
  })

  it('takes in nearby pieces of a country made of islands', () => {
    // Three islands, each within reach of the one before; the box covers all of them.
    expect(focusBox(multi(square(0, 0, 10, 10), square(13, 0, 20, 8), square(24, -2, 30, 6)))).toEqual([0, -2, 30, 10])
  })

  it('takes in a second main body across a stretch of sea', () => {
    // Peninsular and Borneo Malaysia: about 500 km apart.
    expect(focusBox(multi(square(100, 1, 104.5, 6.7), square(109.5, 1, 119, 7)))).toEqual([100, 1, 119, 7])
  })

  it('skips pieces that are tiny next to the main body', () => {
    expect(focusBox(multi(square(0, 0, 30, 20), square(31, 0, 31.1, 0.1)))).toEqual([0, 0, 30, 20])
  })

  it('does not stretch over the date line', () => {
    expect(focusBox(multi(square(100, 50, 180, 70), square(-179, 60, -170, 66)))).toEqual([100, 50, 180, 70])
  })

  it('refuses an empty shape', () => {
    expect(() => focusBox({ type: 'MultiPolygon', coordinates: [] })).toThrow()
  })
})
