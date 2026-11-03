import { Map as MapLibreMap, NavigationControl, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef } from 'react'
import type { Theme } from '../theme/theme'
import { themedStyle } from './style'

// OpenFreeMap serves free vector tiles without a key. We start from its "dark" and "positron" styles.
const STYLE_URL: Record<Theme, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
}

export function MapView({ theme }: { theme: Theme }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!container.current) return
    let map: MapLibreMap | undefined
    let cancelled = false

    fetch(STYLE_URL[theme])
      .then((response) => response.json() as Promise<StyleSpecification>)
      .then((style) => {
        if (cancelled || !container.current) return
        map = new MapLibreMap({
          container: container.current,
          style: themedStyle(style, theme),
          center: [12, 30],
          zoom: 2,
          maxPitch: 70,
          attributionControl: { compact: true },
        })
        map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-right')      })
      .catch(() => {
        /* tiles unreachable: the page stays usable, the map area is simply empty */
      })

    return () => {
      cancelled = true
      map?.remove()
    }
  }, [theme])

  // MapLibre's own stylesheet makes its element position:relative, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" aria-label="World map" />
    </div>
  )
}
