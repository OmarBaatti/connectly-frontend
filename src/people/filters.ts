/** What narrows the people list. Every filter is optional and they all apply together. */
export interface PeopleFilters {
  q: string
  countryCode?: string
  regionCode?: string
  /** Largest distance in km from you to their approximate pin. */
  maxDistanceKm?: number
  /** People who have any of these subjects as an interest. */
  interests: number[]
  friendsOnly: boolean
  onlineOnly: boolean
}

export const NO_FILTERS: PeopleFilters = { q: '', interests: [], friendsOnly: false, onlineOnly: false }

/** The distances offered, in km. The first step of the slider means "any distance". */
export const DISTANCE_STEPS = [10, 25, 50, 100, 250, 500, 1000, 5000] as const

/** How many filters (not counting the name search) are switched on. */
export function activeFilters(f: PeopleFilters): number {
  return [f.countryCode !== undefined, f.maxDistanceKm !== undefined, f.interests.length > 0, f.friendsOnly, f.onlineOnly].filter(Boolean).length
}

/** The same filters with everything but the name search cleared. */
export const cleared = (f: PeopleFilters): PeopleFilters => ({ ...NO_FILTERS, q: f.q })

/** What the server is asked for. Switched-off filters are left out, not sent as empty values. */
export function toQuery(f: PeopleFilters, page: number, size: number) {
  return {
    q: f.q || undefined,
    countryCode: f.countryCode,
    regionCode: f.countryCode ? f.regionCode : undefined,
    maxDistanceKm: f.maxDistanceKm,
    interests: f.interests.length > 0 ? f.interests : undefined,
    friendsOnly: f.friendsOnly || undefined,
    onlineOnly: f.onlineOnly || undefined,
    page,
    size,
  }
}

/** A sentence for the empty list that says what was asked, so the user knows what to relax. */
export function emptyMessage(f: PeopleFilters): string {
  if (f.q) return `No one matches "${f.q}".`
  if (activeFilters(f) > 0) return 'No one matches these filters. Try relaxing one.'
  return 'No one to show.'
}
