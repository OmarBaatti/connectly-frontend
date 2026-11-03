import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import type { Theme } from '../theme/theme'

type Rgb = [number, number, number]

/** Reads the colour notations the OpenFreeMap styles use: #rgb, #rrggbb, rgb()/rgba() and hsl()/hsla(). */
export function parseColor(input: string): { rgb: Rgb; alpha: number } | null {
  const text = input.trim().toLowerCase()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb, alpha: 1 }
  }
  const fn = /^(rgba?|hsla?)\(([^)]+)\)$/.exec(text)
  if (!fn) return null
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean)
  if (parts.length < 3) return null
  const alpha = parts[3] === undefined ? 1 : parseFloat(parts[3])
  if (fn[1].startsWith('rgb')) {
    const rgb = parts.slice(0, 3).map((p) => Math.min(255, Math.max(0, parseFloat(p)))) as Rgb
    return rgb.some(Number.isNaN) ? null : { rgb, alpha }
  }
  const [h, s, l] = [parseFloat(parts[0]), parseFloat(parts[1]) / 100, parseFloat(parts[2]) / 100]
  if ([h, s, l].some(Number.isNaN)) return null
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return { rgb: [channel(0), channel(8), channel(4)], alpha }
}

const DARK_FLOOR: Rgb = [6, 16, 34]
const DARK_CEILING: Rgb = [190, 225, 255]

/** Maps a colour's brightness onto a deep-blue ramp, so any grey style becomes a blue one. */
export function toBlue(color: string): string {
  const parsed = parseColor(color)
  if (!parsed) return color
  const [r, g, b] = parsed.rgb
  const lightness = Math.pow((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, 0.55)
  const mixed = DARK_FLOOR.map((low, i) => Math.round(low + lightness * (DARK_CEILING[i] - low)))
  return `rgba(${mixed.join(',')},${parsed.alpha})`
}

/** Applies `change` to every colour value in a paint property, including colours nested in expressions. */
function mapColors(value: unknown, change: (color: string) => string): unknown {
  if (typeof value === 'string') return parseColor(value) ? change(value) : value
  if (Array.isArray(value)) return value.map((item) => mapColors(item, change))
  return value
}

const ENGLISH_NAME = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]

/** Roads and their labels only appear from this zoom; zoomed out the map should show countries and regions. */
const ROADS_FROM_ZOOM = 10

const PALETTE: Record<
  Theme,
  { background: string; water: string; building: string; country: string; region: string; glow: string; haze: string }
> = {
  dark: { background: '#071326', water: '#0d2a52', building: '#2f6aa8', country: 'rgba(150,205,255,0.7)', region: 'rgba(110,165,225,0.42)', glow: '#3d8fe8', haze: '#0a1d3a' },
  light: { background: '#eaf4ff', water: '#b4d4f2', building: '#b9d3ee', country: 'rgba(30,100,175,0.7)', region: 'rgba(40,115,195,0.6)', glow: '#7ab8f0', haze: '#cfe6fb' },
}

const sourceLayerOf = (layer: LayerSpecification): string | undefined =>
  'source-layer' in layer ? (layer['source-layer'] as string | undefined) : undefined

/**
 * Our own country and region borders, the same in both themes. The stock styles draw regions only when
 * zoomed far in (or not at all), and their lines differ from theme to theme.
 */
function borderLayers(theme: Theme): LayerSpecification[] {
  const colors = PALETTE[theme]
  const common = { source: 'openmaptiles', 'source-layer': 'boundary', layout: { 'line-join': 'round', 'line-cap': 'round' } }
  const width = (low: number, high: number) => ['interpolate', ['linear'], ['zoom'], 2, low, 10, high] as unknown as number
  return [
    {
      ...common,
      id: 'region-borders',
      type: 'line',
      minzoom: 3.5,
      filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': colors.region, 'line-width': width(0.5, 1.4) },
    },
    {
      ...common,
      id: 'country-borders',
      type: 'line',
      // Disputed and claimed borders are separate overlapping lines; drawing them too would stack and glare.
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1], ['!', ['has', 'claimed_by']]],
      paint: { 'line-color': colors.country, 'line-width': width(0.7, 2) },
    },
  ] as LayerSpecification[]
}

/** Our look on top of an OpenFreeMap style: blue palette, calm borders, fewer roads, 3D buildings. */
export function themedStyle(style: StyleSpecification, theme: Theme): StyleSpecification {
  const colors = PALETTE[theme]

  const layers: LayerSpecification[] = style.layers
    .filter((layer) => sourceLayerOf(layer) !== 'boundary')
    .map((layer) => {
      let result: LayerSpecification = layer

      const source = sourceLayerOf(layer)
      if (source === 'transportation' || source === 'transportation_name') {
        result = { ...result, minzoom: Math.max(layer.minzoom ?? 0, ROADS_FROM_ZOOM) } as LayerSpecification
      }

      const layout: Record<string, unknown> | undefined = 'layout' in result && result.layout ? { ...result.layout } : undefined
      // English-only app: show the English name when the map has one, instead of several scripts stacked.
      if (layout && 'text-field' in layout) {
        layout['text-field'] = ENGLISH_NAME
        result = { ...result, layout } as LayerSpecification
      }

      if (!('paint' in result) || !result.paint) return result
      const paint: Record<string, unknown> = { ...result.paint }
      for (const key of Object.keys(paint)) {
        if (key.endsWith('-color') && theme === 'dark') paint[key] = mapColors(paint[key], toBlue)
      }
      if (layer.id === 'background') paint['background-color'] = colors.background
      if (layer.id === 'water') paint['fill-color'] = colors.water
      return { ...result, paint } as LayerSpecification
    })

  const buildings = {
    id: 'buildings-3d',
    type: 'fill-extrusion' as const,
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 14,
    paint: {
      'fill-extrusion-color': colors.building,
      'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8] as unknown as number,
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] as unknown as number,
      'fill-extrusion-opacity': 0.85,
    },
  } as LayerSpecification

  // Borders and buildings go below the first label so names stay readable on top of them.
  const firstLabel = layers.findIndex((layer) => layer.type === 'symbol')
  const at = firstLabel === -1 ? layers.length : firstLabel
  layers.splice(at, 0, ...borderLayers(theme), buildings)
  // Only seen on the globe: a glow around the planet's edge, so it reads as a ball and not a dark disc.
  const sky = {
    'sky-color': colors.haze,
    'horizon-color': colors.glow,
    'fog-color': colors.haze,
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.6,
    'fog-ground-blend': 0.8,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
  } as unknown as StyleSpecification['sky']
  return { ...style, layers, sky }
}
