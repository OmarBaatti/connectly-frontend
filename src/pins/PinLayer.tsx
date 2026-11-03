import { Marker, type Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import { useSession } from '../auth/session'
import { useMyLocation } from '../location/useMyLocation'
import { usePeopleOnMap } from './usePeopleOnMap'
import { usePeopleUi } from '../people/peopleUi'
import { drawnFor, type Drawn, type Index } from './cluster'
import { clusterElement, ownElement, personElement } from './elements'

function remove(marker: Marker) {
  try {
    marker.remove()
  } catch {
    /* the map was already taken down */
  }
}

/** Zooms in on a group just far enough for it to fall apart. */
function zoomInto(map: MapLibreMap, pin: Drawn) {
  map.easeTo({ center: [pin.longitude, pin.latitude], zoom: Math.min((pin.splitsAt ?? map.getZoom() + 2) + 0.2, 17), duration: 500 })
}

/**
 * Draws the people on the map: a photo for one person, a counted bubble for several who are close together (click to
 * zoom in), and a highlighted pin for yourself. Everyone is fetched once and grouped here, so the grouping follows
 * the map as it moves with no request and no delay.
 */
export function PinLayer({ map }: { map: MapLibreMap | null }) {
  const { index } = usePeopleOnMap(map)
  const me = useMyLocation().data
  const user = useSession((s) => s.user)
  const markers = useRef(new Map<string, Marker>())

  // --- the people: redrawn from the browser's own index whenever the map moves or the people change
  useEffect(() => {
    if (!map || !index) return
    const shown = markers.current
    let frame = 0

    const draw = (source: Index) => {
      frame = 0
      const bounds = map.getBounds()
      const wanted = new Map(drawnFor(source, { west: bounds.getWest(), south: bounds.getSouth(), east: bounds.getEast(), north: bounds.getNorth(), zoom: map.getZoom() }).map((pin) => [pin.key, pin]))
      for (const [key, marker] of shown) {
        if (wanted.has(key)) continue
        remove(marker)
        shown.delete(key)
      }
      for (const [key, pin] of wanted) {
        if (shown.has(key)) continue
        const element = pin.person ? personElement(pin.person) : clusterElement(pin.count)
        element.addEventListener('click', (event) => {
          event.stopPropagation()
          if (pin.person) usePeopleUi.getState().openProfile(pin.person.id)
          else zoomInto(map, pin)
        })
        shown.set(key, new Marker({ element }).setLngLat([pin.longitude, pin.latitude]).addTo(map))
      }
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(() => draw(index))
    }

    draw(index)
    map.on('move', soon)
    return () => {
      map.off('move', soon)
      if (frame) cancelAnimationFrame(frame)
      for (const marker of shown.values()) remove(marker)
      shown.clear()
    }
  }, [map, index])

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
    return () => remove(marker)
  }, [map, ownLat, ownLng, username, photo])

  return null
}
