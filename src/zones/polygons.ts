import type { FeatureCollection, Geometry } from 'geojson'
import type { BBox } from './geo'

export interface CountryProperties {
  code: string
  name: string
  bbox: BBox
}

export interface RegionProperties {
  code: string
  name: string
}

export type Countries = FeatureCollection<Geometry, CountryProperties>
export type Regions = FeatureCollection<Geometry, RegionProperties>

// The shapes are static files built by scripts/build-zones.mjs. Each file is fetched once per page.
const countries: { promise?: Promise<Countries> } = {}
const regions = new Map<string, Promise<Regions | null>>()

export function loadCountries(): Promise<Countries> {
  countries.promise ??= fetch('/zones/countries.json').then((response) => {
    if (!response.ok) throw new Error('countries.json not found')
    return response.json() as Promise<Countries>
  })
  return countries.promise
}

/** The regions of one country, or null when that country has no region polygons. */
export function loadRegions(countryCode: string): Promise<Regions | null> {
  let promise = regions.get(countryCode)
  if (!promise) {
    promise = fetch(`/zones/regions/${countryCode}.json`)
      // A host may answer a missing file with its index page instead of a 404, which is not JSON.
      .then((response) => (response.ok && (response.headers.get('content-type') ?? '').includes('json') ? (response.json() as Promise<Regions>) : null))
      .catch(() => null)
    regions.set(countryCode, promise)
  }
  return promise
}
