import { describe, expect, it } from 'vitest'
import { bboxOfBiggestPart } from './geo'

describe('bboxOfBiggestPart', () => {
  it('boxes a single polygon', () => {
    const ring = [[10, 40], [20, 40], [20, 50], [10, 50], [10, 40]]
    expect(bboxOfBiggestPart({ type: 'Polygon', coordinates: [ring] })).toEqual([10, 40, 20, 50])
  })

  it('ignores small far-away islands', () => {
    const mainland = [[0, 0], [30, 0], [30, 20], [0, 20], [0, 0]]
    const island = [[-170, 60], [-169, 60], [-169, 61], [-170, 61], [-170, 60]]
    expect(bboxOfBiggestPart({ type: 'MultiPolygon', coordinates: [[island], [mainland]] })).toEqual([0, 0, 30, 20])
  })

  it('refuses an empty shape', () => {
    expect(() => bboxOfBiggestPart({ type: 'MultiPolygon', coordinates: [] })).toThrow()
  })
})
