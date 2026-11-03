import { Marker, Popup, type Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { useSession } from '../auth/session'
import { useMyLocation } from '../location/useMyLocation'
import { clusterElement, ownElement, personElement } from './elements'
import type { MapPin } from './types'
import { usePins } from './usePins'
import { viewportOf, type Viewport } from './viewport'

/** After the map stops moving, wait this long before asking for the pins of the new view. */
const SETTLE_MS = 250

/** Same key, same marker: a pin that did not change is left alone instead of being redrawn. */
const keyOf = (pin: MapPin) => `${pin.user ? `u${pin.user.id}` : 'c'}@${pin.latitude.toFixed(4)},${pin.longitude.toFixed(4)}#${pin.count}`

function remove(marker: Marker) {
  try {
    marker.remove()
  } catch {
    /* the map was already taken down */
  }
}

function card(user: NonNullable<MapPin['user']>): HTMLElement {
  const box = document.createElement('div')
  box.className = 'text-sm font-medium'
  box.textContent = user.username
  return box
}

/**
 * Draws the people on the map: a photo for one person, a counted bubble for several close together (zoom in on
 * click), and a highlighted pin for yourself. The server does the grouping; this asks again when the map stops
 * moving. Renders nothing itself.
 */
export function PinLayer({ map }: { map: MapLibreMap | null }) {
  const [viewport, setViewport] = useState<Viewport | null>(null)
  const pins = usePins(viewport).data
  const me = useMyLocation().data
  const user = useSession((s) => s.user)
  const markers = useRef(new Map<string, Marker>())
  const ownMarker = useRef<Marker | null>(null)

  // --- what is on screen
  useEffect(() => {
    if (!map) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => setViewport(viewportOf(map.getBounds(), map.getZoom()))
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(update, SETTLE_MS)
    }
    update()
    map.on('moveend', soon)
    return () => {
      clearTimeout(timer)
      map.off('moveend', soon)
    }
  }, [map])

  // --- the people
  useEffect(() => {
    if (!map || !pins) return
    const shown = markers.current
    const wanted = new Map(pins.map((pin) => [keyOf(pin), pin]))

    for (const [key, marker] of shown) {
      if (wanted.has(key)) continue
      remove(marker)
      shown.delete(key)
    }
    for (const [key, pin] of wanted) {
      if (shown.has(key)) continue
      const person = pin.count === 1 ? pin.user : undefined
      const element = person ? personElement(person) : clusterElement(pin.count)
      element.addEventListener('click', (event) => {
        event.stopPropagation()
        if (person) {
          new Popup({ closeButton: false, offset: 26 }).setLngLat([pin.longitude, pin.latitude]).setDOMContent(card(person)).addTo(map)
        } else {
          map.easeTo({ center: [pin.longitude, pin.latitude], zoom: Math.min(map.getZoom() + 2.5, 16), duration: 600 })
        }
      })
      shown.set(key, new Marker({ element }).setLngLat([pin.longitude, pin.latitude]).addTo(map))
    }
  }, [map, pins])

  // --- you
  const visible = me?.mode === 'SHIFTED' && me.latitude != null && me.longitude != null
  const ownLat = visible ? me.latitude : undefined
  const ownLng = visible ? me.longitude : undefined
  const username = user?.username
  const photo = user?.profileImageUrl
  useEffect(() => {
    if (!map || ownLat === undefined || ownLng === undefined || !username) return
    const element = ownElement(username, photo)
    const marker = new Marker({ element }).setLngLat([ownLng, ownLat]).addTo(map)
    marker.getElement().style.zIndex = '2'
    ownMarker.current = marker
    return () => {
      remove(marker)
      ownMarker.current = null
    }
  }, [map, ownLat, ownLng, username, photo])

  // --- clean up when the map is replaced (a theme change) or the page closes
  useEffect(() => {
    const shown = markers.current
    return () => {
      for (const marker of shown.values()) remove(marker)
      shown.clear()
    }
  }, [map])

  return null
}
