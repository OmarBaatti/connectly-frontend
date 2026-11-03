import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef } from 'react'
import { useProjection } from './projection'
import type { Theme } from '../theme/theme'
import { themedStyle } from './style'

// MapLibre finds its worker next to its own file, which no longer exists once Vite bundles the app into
// one script (the map then stays blank). Vite builds the worker as its own file and we point MapLibre at it.
setWorkerUrl(workerUrl)

// OpenFreeMap serves free vector tiles without a key. We start from its "dark" and "positron" styles.
const STYLE_URL: Record<Theme, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
}

/** `onReady` gets the map once its style has loaded, and null when it is taken down (a theme change builds a new one). */
export function MapView({ theme, onReady }: { theme: Theme; onReady?: (map: MapLibreMap | null) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const ready = useRef(onReady)
  const live = useRef<MapLibreMap | null>(null)
  useEffect(() => {
    ready.current = onReady
  })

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
          style: { ...themedStyle(style, theme), projection: { type: useProjection.getState().projection } },
          center: [12, 30],
          zoom: 2,
          maxPitch: 70,
          attributionControl: { compact: true },
        })
        map.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-left')
        // The credit (required by the OpenStreetMap and OpenFreeMap licences) stays on the map as an "i" button
        // instead of an open text line; it is also listed in Settings under About.
        map.once('load', () => {
          const credit = container.current?.querySelector('.maplibregl-ctrl-attrib')
          credit?.classList.remove('maplibregl-compact-show')
          credit?.removeAttribute('open')
          live.current = map ?? null
          ready.current?.(map ?? null)
        })
      })
      .catch(() => {
        /* tiles unreachable: the page stays usable, the map area is simply empty */
      })

    // Docked panels opening and closing change the map's width without a window resize, so it is told.
    const watcher = new ResizeObserver(() => map?.resize())
    watcher.observe(container.current)

    return () => {
      watcher.disconnect()
      cancelled = true
      live.current = null
      ready.current?.(null)
      map?.remove()
    }
  }, [theme])

  // Switching between the flat map and the globe changes the live map; nothing is rebuilt.
  const projection = useProjection((s) => s.projection)
  useEffect(() => {
    const map = live.current
    if (map) map.setProjection({ type: projection })
  }, [projection])

  // MapLibre's own stylesheet makes its element position:relative, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" aria-label="World map" />
    </div>
  )
}
