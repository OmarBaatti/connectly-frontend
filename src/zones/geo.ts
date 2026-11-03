export type BBox = [west: number, south: number, east: number, north: number]

type Geometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] }

/** Pieces closer than this to the country's main body are framed with it. */
const NEAR_KM = 600
/** Pieces smaller than this share of the biggest one are not worth framing. */
const MIN_PART = 0.01

/** Approximate area of a ring in km², good enough to rank the pieces of one country. */
export function ringArea(ring: number[][]): number {
  let sum = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1])
  const midLat = ring.reduce((total, point) => total + point[1], 0) / ring.length
  return Math.abs(sum / 2) * 111 * 111 * Math.cos((midLat * Math.PI) / 180)
}

function boxOf(ring: number[][]): BBox {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  for (const [x, y] of ring) {
    west = Math.min(west, x)
    east = Math.max(east, x)
    south = Math.min(south, y)
    north = Math.max(north, y)
  }
  return [west, south, east, north]
}

/** Distance in km between two boxes, 0 when they touch or overlap. */
function gapKm(a: BBox, b: BBox): number {
  const midLat = (Math.max(a[1], b[1]) + Math.min(a[3], b[3])) / 2
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]) * 111 * Math.cos((midLat * Math.PI) / 180)
  const dy = Math.max(0, a[1] - b[3], b[1] - a[3]) * 111
  return Math.hypot(dx, dy)
}

/**
 * The box "zoom to this country" frames: the biggest piece plus every sizeable piece near it, so Indonesia and
 * Malaysia show all their islands while France does not stretch to Guiana, Australia to its far territories or
 * the United States to Hawaii, and Russia does not try to show the whole world across the date line.
 */
export function focusBox(geometry: Geometry): BBox {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  const parts = polygons.map(([outer]) => ({ box: boxOf(outer), area: ringArea(outer) })).sort((a, b) => b.area - a.area)
  if (parts.length === 0) throw new Error('A shape needs at least one polygon')

  let union = parts[0].box
  const joined = new Set([parts[0]])
  for (let grew = true; grew; ) {
    grew = false
    for (const part of parts) {
      if (joined.has(part) || part.area < parts[0].area * MIN_PART || gapKm(union, part.box) > NEAR_KM) continue
      const next: BBox = [Math.min(union[0], part.box[0]), Math.min(union[1], part.box[1]), Math.max(union[2], part.box[2]), Math.max(union[3], part.box[3])]
      // A piece across the date line would stretch the box over the whole world.
      if (next[2] - next[0] > 180) continue
      union = next
      joined.add(part)
      grew = true
    }
  }
  return union
}
