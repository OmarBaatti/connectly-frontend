import { Marker, type Map as MapLibreMap } from 'maplibre-gl'
import { useEffect } from 'react'
import { describeError } from '../api/errors'
import { localizeTimes } from '../chat/format'
import { Button, FormMessage } from '../components/Button'
import { wrapLongitude } from '../pins/viewport'
import { modeInfo } from './modes'
import { usePickStore } from './pickStore'
import { useUpdateLocation } from './useMyLocation'

/**
 * "Click where you are": while picking, the map waits for a click, shows the chosen place, and asks to confirm
 * before anything is sent. The server keeps the real position private; others only ever see a shifted point.
 */
export function LocationPicker({ map }: { map: MapLibreMap | null }) {
  const { mode, point, choose, cancel } = usePickStore()
  const update = useUpdateLocation()

  useEffect(() => {
    if (!map || !mode) return
    const canvas = map.getCanvas()
    canvas.style.cursor = 'crosshair'
    const onClick = (event: { lngLat: { lat: number; lng: number } }) =>
      choose({ latitude: event.lngLat.lat, longitude: wrapLongitude(event.lngLat.lng) })
    map.on('click', onClick)
    return () => {
      map.off('click', onClick)
      canvas.style.cursor = ''
    }
  }, [map, mode, choose])

  useEffect(() => {
    if (!map || !point) return
    const marker = new Marker({ color: '#7cc8ff' }).setLngLat([point.longitude, point.latitude]).addTo(map)
    return () => {
      try {
        marker.remove()
      } catch {
        /* the map was already taken down */
      }
    }
  }, [map, point])

  if (!mode) return null

  async function confirm() {
    if (!mode || !point) return
    try {
      await update.mutateAsync({ mode, ...point })
      cancel()
      if (mode === 'SHIFTED') map?.flyTo({ center: [point.longitude, point.latitude], zoom: 7, duration: 900 })
    } catch {
      /* the message is shown below */
    }
  }

  return (
    <section
      aria-label="Choose your place"
      className="glass-strong pointer-events-auto absolute top-16 left-1/2 z-20 w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl p-4"
    >
      {point ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            <strong>{modeInfo(mode).title}</strong> from this place?
            {mode === 'SHIFTED' && <span className="text-ink-soft"> A pin will appear a random 5 to 10 km away from it.</span>}
          </p>
          <FormMessage error={update.isError ? localizeTimes(describeError(update.error)) : null} />
          <div className="flex gap-2">
            <Button onClick={() => void confirm()} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Use this place'}
            </Button>
            <Button variant="ghost" onClick={() => usePickStore.getState().start(mode)} disabled={update.isPending}>
              Pick another
            </Button>
            <Button variant="ghost" onClick={cancel} disabled={update.isPending}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm">Click on the map where you are.</p>
          <Button variant="ghost" onClick={cancel}>
            Cancel
          </Button>
        </div>
      )}
    </section>
  )
}
