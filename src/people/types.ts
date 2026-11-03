import type { components } from '../api/schema'

export type Relationship = NonNullable<components['schemas']['PublicUserResponse']['relationship']>

export type PeopleScope = 'ALL' | 'NEARBY' | 'ZONE' | 'FRIENDS' | 'ONLINE'

/** A row of the people list with every field present; the generated API types mark them all optional. */
export interface Person {
  id: number
  username: string
  firstName: string
  profileImageUrl?: string
  countryCode?: string
  countryName?: string
  regionName?: string
  latitude?: number
  longitude?: number
  distanceKm?: number
  online: boolean
  relationship: Relationship
}

/** The server writes a missing value as JSON null; here it is always `undefined`, so one check is enough. */
export function toPerson(raw: components['schemas']['PersonResponse']): Person {
  return {
    id: raw.id ?? 0,
    username: raw.username ?? '?',
    firstName: raw.firstName ?? '',
    profileImageUrl: raw.profileImageUrl ?? undefined,
    countryCode: raw.countryCode ?? undefined,
    countryName: raw.countryName ?? undefined,
    regionName: raw.regionName ?? undefined,
    latitude: raw.latitude ?? undefined,
    longitude: raw.longitude ?? undefined,
    distanceKm: raw.distanceKm ?? undefined,
    online: raw.online ?? false,
    relationship: raw.relationship ?? 'NONE',
  }
}

/** "Lazio, Italy", "Italy", or nothing for someone who shares no place. */
export const placeOf = (p: Pick<Person, 'regionName' | 'countryName'>) => [p.regionName, p.countryName].filter(Boolean).join(', ')
