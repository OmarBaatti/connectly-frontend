import Supercluster from 'supercluster'
import { wrapLongitude } from './viewport'

/** A person on the map, as the server sends them. */
export interface MapPerson {
  id: number
  username: string
  profileImageUrl?: string
  latitude: number
  longitude: number
}

/** Something to draw: one person, or a group of people who are close together at this zoom. */
export interface Drawn {
  /** Stable while the thing looks the same, so its marker is kept instead of being rebuilt. */
  key: string
  latitude: number
  longitude: number
  count: number
  /** Set when exactly one person. */
  person?: MapPerson
  /** For a group: the zoom at which it falls apart, so a click can zoom in just far enough. */
  splitsAt?: number
}

type Properties = { person: MapPerson }

/** Two pins closer than this many pixels on screen become one group. */
export const GROUP_RADIUS_PX = 46
/** Beyond this zoom every person is drawn alone, however close. */
export const MAX_GROUP_ZOOM = 16

export type Index = Supercluster<Properties>

/** Builds the grouping for everyone; done once per answer from the server, and reused for every pan and zoom. */
export function buildIndex(people: MapPerson[]): Index {
  const index = new Supercluster<Properties>({ radius: GROUP_RADIUS_PX, maxZoom: MAX_GROUP_ZOOM, minPoints: 2, extent: 512 })
  index.load(
    people.map((person) => ({
      type: 'Feature' as const,
      properties: { person },
      geometry: { type: 'Point' as const, coordinates: [person.longitude, person.latitude] },
    })),
  )
  return index
}

interface View {
  west: number
  south: number
  east: number
  north: number
  zoom: number
}

/** What to draw for the part of the world on screen, worked out in the browser with no request. */
export function drawnFor(index: Index, view: View): Drawn[] {
  const wide = view.east - view.west >= 360
  const west = wide ? -180 : wrapLongitude(view.west)
  const east = wide ? 180 : wrapLongitude(view.east)
  // A west edge east of the east edge means the view crosses the date line; Supercluster understands that too.
  const found = index.getClusters([west, Math.max(-90, view.south), east, Math.min(90, view.north)], Math.max(0, Math.min(MAX_GROUP_ZOOM + 1, Math.floor(view.zoom))))
  return found.map((feature): Drawn => {
    const [longitude, latitude] = feature.geometry.coordinates
    const properties = feature.properties as Partial<Properties> & { cluster?: boolean; cluster_id?: number; point_count?: number }
    if (properties.cluster && properties.cluster_id !== undefined) {
      const count = properties.point_count ?? 2
      return { key: `g${properties.cluster_id}#${count}`, latitude, longitude, count, splitsAt: index.getClusterExpansionZoom(properties.cluster_id) }
    }
    const person = (properties as Properties).person
    return { key: `p${person.id}`, latitude, longitude, count: 1, person }
  })
}
