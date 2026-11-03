/** One thing on the map: a single person, or a group (count above 1) with no person attached. */
export interface MapPin {
  latitude: number
  longitude: number
  count: number
  user?: { id: number; username: string; profileImageUrl?: string }
}
