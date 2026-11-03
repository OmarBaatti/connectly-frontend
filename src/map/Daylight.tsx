import type { ImageSource, Map as MapLibreMap } from 'maplibre-gl'
import { useEffect } from 'react'
import { useProjection } from './projection'
import { MERCATOR_LIMIT, nightPixels, subsolarPoint } from './sun'

const SOURCE = 'daylight'
const LAYER = 'daylight-night'
const SIZE = 512
const REFRESH_MS = 60_000

const CORNERS: [[number, number], [number, number], [number, number], [number, number]] = [
  [-180, MERCATOR_LIMIT],
  [180, MERCATOR_LIMIT],
  [180, -MERCATOR_LIMIT],
  [-180, -MERCATOR_LIMIT],
]

function picture(): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) return null
  context.putImageData(new ImageData(nightPixels(subsolarPoint(new Date()), SIZE), SIZE, SIZE), 0, 0)
  return canvas.toDataURL('image/png')
}

function attempt(action: () => void) {
  try {
    action()
  } catch {
    /* the map was taken down meanwhile */
  }
}

/**
 * On the globe, the night side is shaded where the sun really is right now (it moves with the clock and is redrawn
 * every minute). The flat map stays as it was.
 */
export function Daylight({ map }: { map: MapLibreMap | null }) {
  const globe = useProjection((s) => s.projection === 'globe')

  useEffect(() => {
    if (!map || !globe) return
    const draw = () => {
      const url = picture()
      if (!url) return
      attempt(() => {
        const source = map.getSource(SOURCE) as ImageSource | undefined
        if (source) {
          source.updateImage({ url, coordinates: CORNERS })
          return
        }
        map.addSource(SOURCE, { type: 'image', url, coordinates: CORNERS })
        // Under the names and our borders, over the land and sea.
        const label = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id
        map.addLayer({ id: LAYER, type: 'raster', source: SOURCE, paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, label)
      })
    }
    draw()
    const timer = window.setInterval(draw, REFRESH_MS)
    return () => {
      window.clearInterval(timer)
      attempt(() => {
        if (map.getLayer(LAYER)) map.removeLayer(LAYER)
        if (map.getSource(SOURCE)) map.removeSource(SOURCE)
      })
    }
  }, [map, globe])

  return null
}
