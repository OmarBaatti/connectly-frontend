import type { SubjectRef } from '../subjects/types'

/** A country or region that opens a chat room. */
export interface Zone {
  code: string
  name: string
  roomId: number
}

export type Selection =
  | { level: 'none' }
  | { level: 'global' }
  | { level: 'subject'; subject: SubjectRef }
  | { level: 'country'; country: Zone }
  | { level: 'region'; country: Zone; region: Zone }

/** What is under the pointer: the country, and the region of that country when regions are showing. */
export interface Hit {
  country?: Zone
  region?: Zone
}

export const NO_SELECTION: Selection = { level: 'none' }

/**
 * What a click on the map selects next.
 *  - the ocean does nothing;
 *  - the first click in a country opens the country chat;
 *  - a click on a region of the selected country opens that region's chat, and moves between regions;
 *  - a second click on the selected region goes back to the country.
 * `null` means the selection stays as it is.
 */
export function nextSelection(current: Selection, hit: Hit): Selection | null {
  if (!hit.country) return null
  const country: Selection = { level: 'country', country: hit.country }
  if (!hit.region) return country

  const inSelectedCountry = current.level === 'country' || current.level === 'region' ? current.country.code === hit.country.code : false
  if (!inSelectedCountry) return country
  if (current.level === 'region' && current.region.code === hit.region.code) return country
  return { level: 'region', country: hit.country, region: hit.region }
}

/** The chat room a selection opens, if any. */
export function roomOf(selection: Selection, globalRoomId: number | undefined): number | undefined {
  switch (selection.level) {
    case 'global':
      return globalRoomId
    case 'subject':
      return selection.subject.roomId
    case 'country':
      return selection.country.roomId
    case 'region':
      return selection.region.roomId
    default:
      return undefined
  }
}
