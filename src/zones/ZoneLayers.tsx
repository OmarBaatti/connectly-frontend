import type { GeoJSONSource, LayerSpecification, Map as MapLibreMap, MapMouseEvent, PointLike } from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import type { BBox } from './geo'
import { usePickStore } from '../location/pickStore'
import { loadCountries, loadRegions } from './polygons'
import { nextSelection, type Hit, type Selection, type Zone } from './selection'
import { useRegionRooms, useZoneData } from './useZoneData'
import { useZoneStore } from './zoneStore'

const COUNTRIES = 'zone-countries'
const REGIONS = 'zone-regions'
const COUNTRY_FILL = 'zone-country-fill'
const REGION_FILL = 'zone-region-fill'
/** Regions are drawn from this zoom; below it the map is a world of countries. */
const REGIONS_FROM_ZOOM = 3.5
/** From this zoom the country under the middle of the screen is the one whose regions are shown. */
const FOLLOW_CENTER_FROM_ZOOM = 5

const EMPTY = { type: 'FeatureCollection', features: [] } as const

const flag = (name: string) => ['boolean', ['feature-state', name], false]
/** A value that depends on whether a zone is selected, hovered, or neither. */
const emphasis = (selected: number, hover: number, rest: number) => ['case', flag('selected'), selected, flag('hover'), hover, rest]

function zoneLayers(accent: string): LayerSpecification[] {
  return [
    // The fill is almost invisible when idle but still there, so the pointer can find the country under it.
    { id: COUNTRY_FILL, type: 'fill', source: COUNTRIES, paint: { 'fill-color': accent, 'fill-opacity': emphasis(0.16, 0.1, 0.004) } },
    { id: 'zone-country-line', type: 'line', source: COUNTRIES, paint: { 'line-color': accent, 'line-width': emphasis(2.4, 1.6, 0), 'line-opacity': emphasis(0.95, 0.7, 0) } },
    { id: REGION_FILL, type: 'fill', source: REGIONS, minzoom: REGIONS_FROM_ZOOM, paint: { 'fill-color': accent, 'fill-opacity': emphasis(0.26, 0.16, 0.006) } },
    { id: 'zone-region-line', type: 'line', source: REGIONS, minzoom: REGIONS_FROM_ZOOM, paint: { 'line-color': accent, 'line-width': emphasis(2.4, 1.8, 0.8), 'line-opacity': emphasis(1, 0.85, 0.4) } },
  ] as unknown as LayerSpecification[]
}

/** Runs a map call that may fail because the map was already taken down (a theme change rebuilds it). */
function attempt(action: () => void) {
  try {
    action()
  } catch {
    /* the map is gone; nothing left to update */
  }
}

/**
 * Draws the zones on the map and turns pointer movements into selections: hovering highlights the country or
 * region under the pointer, clicking selects it (see nextSelection for the rules). Renders nothing itself.
 */
export function ZoneLayers({ map }: { map: MapLibreMap | null }) {
  const zones = useZoneData().data
  const activeCountry = useZoneStore((s) => s.activeCountry)
  const selection = useZoneStore((s) => s.selection)
  const regionRooms = useRegionRooms(activeCountry).data

  // The map handlers live as long as the map, so they read the latest data through this ref.
  const live = useRef({ zones, regionRooms })
  useEffect(() => {
    live.current = { zones, regionRooms }
  })
  const boxes = useRef(new Map<string, BBox>())

  // --- sources, layers and pointer handlers
  useEffect(() => {
    if (!map) return
    let cancelled = false
    let hovered: { source: string; id: string } | null = null
    const store = useZoneStore.getState

    const hitAt = (point: PointLike): { hit: Hit; regionId?: string; countryId?: string } => {
      const layers = ['zone-region-fill', COUNTRY_FILL].filter((id) => map.getLayer(id))
      const found = map.queryRenderedFeatures(point, { layers })
      const countryFeature = found.find((f) => f.layer.id === COUNTRY_FILL)
      const regionFeature = found.find((f) => f.layer.id === REGION_FILL)
      const { zones: z, regionRooms: rooms } = live.current

      // A region always belongs to the country whose regions are showing; trust that over a border pixel.
      const countryCode = regionFeature ? store().activeCountry : (countryFeature?.properties?.code as string | undefined)
      const entry = countryCode ? z?.countries?.find((c) => c.code === countryCode) : undefined
      const country: Zone | undefined = entry?.code && entry.name && entry.roomId ? { code: entry.code, name: entry.name, roomId: entry.roomId } : undefined

      const regionEntry = regionFeature ? rooms?.find((r) => r.code === regionFeature.properties?.code) : undefined
      const region: Zone | undefined = country && regionEntry?.code && regionEntry.name && regionEntry.roomId
        ? { code: regionEntry.code, name: regionEntry.name, roomId: regionEntry.roomId }
        : undefined
      return {
        hit: { country, region },
        regionId: region ? (regionFeature?.properties?.code as string) : undefined,
        countryId: country?.code,
      }
    }

    const setHover = (target: { source: string; id: string } | null, name: string | null) => {
      if (hovered?.source === target?.source && hovered?.id === target?.id) return
      if (hovered) attempt(() => map.setFeatureState(hovered!, { hover: false }))
      hovered = target
      if (target) attempt(() => map.setFeatureState(target, { hover: true }))
      store().setHover(name)
    }

    /** While a place is being picked, or on a person's pin, the map belongs to that, not to the zones. */
    const busy = (event: MapMouseEvent) =>
      usePickStore.getState().mode !== null || Boolean((event.originalEvent?.target as HTMLElement | null)?.closest?.('[data-pin]'))

    const onMove = (event: MapMouseEvent) => {
      if (usePickStore.getState().mode !== null) return setHover(null, null)
      const { hit, regionId, countryId } = hitAt(event.point)
      const target = hit.region && regionId ? { source: REGIONS, id: regionId } : hit.country && countryId ? { source: COUNTRIES, id: countryId } : null
      setHover(target, hit.region?.name ?? hit.country?.name ?? null)
      map.getCanvas().style.cursor = hit.country ? 'pointer' : ''
    }
    const onLeave = () => setHover(null, null)
    const onClick = (event: MapMouseEvent) => {
      if (busy(event)) return
      const next = nextSelection(store().selection, hitAt(event.point).hit)
      if (next) store().select(next)
    }
    /** Which country's regions to show: the one in the middle of the screen once you are zoomed in. */
    const onMoveEnd = () => {
      const { selection: current } = store()
      const selected = current.level === 'country' || current.level === 'region' ? current.country.code : null
      let follow: string | null = null
      if (map.getZoom() >= FOLLOW_CENTER_FROM_ZOOM && map.getLayer(COUNTRY_FILL)) {
        const middle = map.queryRenderedFeatures(map.project(map.getCenter()), { layers: [COUNTRY_FILL] })[0]
        follow = (middle?.properties?.code as string | undefined) ?? null
      }
      store().setActiveCountry(follow ?? selected)
    }

    void loadCountries().then((data) => {
      if (cancelled) return
      boxes.current = new Map(data.features.map((f) => [f.properties.code, f.properties.bbox]))
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#7cc8ff'
      // Zones go under the labels, so place names stay readable on top of them.
      const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id
      map.addSource(COUNTRIES, { type: 'geojson', data, promoteId: 'code' })
      map.addSource(REGIONS, { type: 'geojson', data: EMPTY as never, promoteId: 'code' })
      for (const layer of zoneLayers(accent)) map.addLayer(layer, firstLabel)
      map.on('mousemove', onMove)
      map.on('mouseout', onLeave)
      map.on('click', onClick)
      map.on('moveend', onMoveEnd)
      onMoveEnd()
    })

    return () => {
      cancelled = true
      attempt(() => {
        map.off('mousemove', onMove)
        map.off('mouseout', onLeave)
        map.off('click', onClick)
        map.off('moveend', onMoveEnd)
      })
      store().setHover(null)
    }
  }, [map])

  // --- the regions of the active country
  useEffect(() => {
    if (!map) return
    let cancelled = false
    const show = (data: unknown) => {
      const source = map.getSource(REGIONS) as GeoJSONSource | undefined
      if (source) attempt(() => source.setData(data as never))
    }
    if (!activeCountry) {
      show(EMPTY)
      return
    }
    void loadRegions(activeCountry).then((data) => {
      if (cancelled) return
      show(data ?? EMPTY)
    })
    return () => {
      cancelled = true
    }
  }, [map, activeCountry])

  // --- highlight and move to what is selected
  const shown = useRef<{ source: string; id: string }[]>([])
  const previous = useRef<Selection>(selection)
  useEffect(() => {
    if (!map) return
    const apply = () => {
      for (const target of shown.current) attempt(() => map.setFeatureState(target, { selected: false }))
      shown.current = []
      if (selection.level === 'country' || selection.level === 'region') {
        shown.current.push({ source: COUNTRIES, id: selection.country.code })
        if (selection.level === 'region') shown.current.push({ source: REGIONS, id: selection.region.code })
      }
      for (const target of shown.current) attempt(() => map.setFeatureState(target, { selected: true }))
    }
    // The sources load a moment after the map; wait for them rather than missing the first selection.
    if (map.getSource(COUNTRIES)) apply()
    else map.once('sourcedata', apply)

    if (selection.level === 'country' || selection.level === 'region') useZoneStore.getState().setActiveCountry(selection.country.code)

    const was = previous.current
    previous.current = selection
    const wasCountry = was.level === 'country' || was.level === 'region' ? was.country.code : null
    if (selection.level === 'global' && was.level !== 'global') {
      attempt(() => map.flyTo({ center: [12, 30], zoom: 2, duration: 900 }))
    } else if ((selection.level === 'country' || selection.level === 'region') && selection.country.code !== wasCountry) {
      const box = boxes.current.get(selection.country.code)
      if (box) attempt(() => map.fitBounds(box, { padding: { top: 100, left: 40, right: 40, bottom: 40 }, maxZoom: 7, duration: 900 }))
    }
  }, [map, selection])

  return null
}
