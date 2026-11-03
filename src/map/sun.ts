const RAD = Math.PI / 180

/** Where the sun stands straight overhead, in degrees (accurate to about 0.02°). */
export function subsolarPoint(date: Date): { latitude: number; longitude: number } {
  const days = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0
  const meanLongitude = 280.46 + 0.9856474 * days
  const anomaly = (357.528 + 0.9856003 * days) * RAD
  const eclipticLongitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD
  const obliquity = (23.439 - 0.0000004 * days) * RAD
  const latitude = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude)) / RAD
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude)) / RAD
  const siderealHours = 18.697374558 + 24.06570982441908 * days
  const longitude = ((((rightAscension - siderealHours * 15) % 360) + 540) % 360) - 180
  return { latitude, longitude }
}

/** Sun height above the horizon in degrees at a place, given where the sun is overhead. */
export function sunAltitude(latitude: number, longitude: number, sun: { latitude: number; longitude: number }): number {
  const sine =
    Math.sin(latitude * RAD) * Math.sin(sun.latitude * RAD) +
    Math.cos(latitude * RAD) * Math.cos(sun.latitude * RAD) * Math.cos((longitude - sun.longitude) * RAD)
  return Math.asin(Math.max(-1, Math.min(1, sine))) / RAD
}

/** How much warm light the sun adds straight overhead (0 to 1). */
export const DAY_GLOW = 0.14
/** The darkest the night side gets (0 to 1). */
export const NIGHT_DARKNESS = 0.72
/** Twilight: shade starts when the sun is this many degrees above the horizon and is full this far below it. */
const TWILIGHT_FROM = 2
const TWILIGHT_TO = -16

/** How much to darken a place for the sun's height there: 0 in daylight, rising smoothly through dusk to full night. */
export function nightShade(altitude: number): number {
  const t = Math.max(0, Math.min(1, (TWILIGHT_FROM - altitude) / (TWILIGHT_FROM - TWILIGHT_TO)))
  return NIGHT_DARKNESS * t * t * (3 - 2 * t)
}

/** The latitude limits of a Web Mercator map, which is what the picture covers. */
export const MERCATOR_LIMIT = 85.0511

/**
 * An RGBA picture of the whole world (rows are Web Mercator, so it can be laid over the map as it is) in which the
 * night side is dark and the day side lightly lit, brightest straight under the sun.
 */
export function nightPixels(sun: { latitude: number; longitude: number }, size: number): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(new ArrayBuffer(size * size * 4))
  const sinSun = Math.sin(sun.latitude * RAD)
  const cosSun = Math.cos(sun.latitude * RAD)
  const columns = new Float64Array(size)
  for (let x = 0; x < size; x++) columns[x] = Math.cos(((x + 0.5) / size) * 2 * Math.PI - Math.PI - sun.longitude * RAD)
  for (let y = 0; y < size; y++) {
    const latitude = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / size)))
    const a = Math.sin(latitude) * sinSun
    const b = Math.cos(latitude) * cosSun
    for (let x = 0; x < size; x++) {
      const altitude = Math.asin(Math.max(-1, Math.min(1, a + b * columns[x]))) / RAD
      const at = (y * size + x) * 4
      const shade = nightShade(altitude)
      const lit = altitude > 0 ? DAY_GLOW * Math.sin(altitude * RAD) : 0
      const night = shade >= lit
      pixels[at] = night ? 3 : 255
      pixels[at + 1] = night ? 8 : 238
      pixels[at + 2] = night ? 22 : 190
      pixels[at + 3] = Math.round((night ? shade : lit) * 255)
    }
  }
  return pixels
}
