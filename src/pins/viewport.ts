/** The part of the world on screen, in the form the map-pins endpoint takes. */
export interface Viewport {
  west: number
  south: number
  east: number
  north: number
  zoom: number
}

interface Bounds {
  getWest(): number
  getSouth(): number
  getEast(): number
  getNorth(): number
}

/** Brings any longitude (a map dragged around the world reports values like 190 or -400) into -180..180. */
export const wrapLongitude = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * Turns what the map reports into a request: longitudes wrapped (a west edge east of the east edge means the view
 * crosses the date line, which the server understands), the whole world when the view is wider than the world, and
 * numbers rounded outward so a small drag asks for the same thing and can be served from the cache.
 */
export function viewportOf(bounds: Bounds, zoom: number): Viewport {
  const wide = bounds.getEast() - bounds.getWest() >= 360
  const outward = (value: number, up: boolean) => (up ? Math.ceil(value * 20) : Math.floor(value * 20)) / 20
  return {
    west: wide ? -180 : outward(wrapLongitude(bounds.getWest()), false),
    east: wide ? 180 : outward(wrapLongitude(bounds.getEast()), true),
    south: outward(clamp(bounds.getSouth(), -90, 90), false),
    north: outward(clamp(bounds.getNorth(), -90, 90), true),
    // Half steps: the grouping changes smoothly with zoom, and a tiny zoom change does not refetch.
    zoom: clamp(Math.round(zoom * 2) / 2, 0, 22),
  }
}
