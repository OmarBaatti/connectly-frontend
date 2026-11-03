export type BBox = [west: number, south: number, east: number, north: number]

type Geometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] }

/**
 * The bounding box of a shape's biggest piece. Using the whole shape would make "zoom to Russia" or "zoom to
 * the United States" frame the world, because their islands lie on both sides of the date line.
 */
export function bboxOfBiggestPart(geometry: Geometry): BBox {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let best: { area: number; box: BBox } | null = null
  for (const polygon of polygons) {
    let west = Infinity
    let south = Infinity
    let east = -Infinity
    let north = -Infinity
    for (const [x, y] of polygon[0]) {
      west = Math.min(west, x)
      east = Math.max(east, x)
      south = Math.min(south, y)
      north = Math.max(north, y)
    }
    const area = (east - west) * (north - south)
    if (!best || area > best.area) best = { area, box: [west, south, east, north] }
  }
  if (!best) throw new Error('A shape needs at least one polygon')
  return best.box
}
