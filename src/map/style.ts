import type { StyleSpecification } from 'maplibre-gl'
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

const PALETTE: Record<Theme, { background: string; water: string; building: string }> = {
  dark: { background: '#071326', water: '#0d2a52', building: '#2f6aa8' },
  light: { background: '#eaf4ff', water: '#b4d4f2', building: '#b9d3ee' },
}

/** Our look on top of an OpenFreeMap style: blue palette, plus 3D buildings once zoomed in. */
export function themedStyle(style: StyleSpecification, theme: Theme): StyleSpecification {
  const colors = PALETTE[theme]
  const layers = style.layers.map((layer) => {
    if (!('paint' in layer) || !layer.paint) return layer
    const layout: Record<string, unknown> | undefined = 'layout' in layer && layer.layout ? { ...layer.layout } : undefined
    // English-only app: show the English name when the map has one, instead of several scripts stacked.
    if (layout && 'text-field' in layout) layout['text-field'] = ENGLISH_NAME
    const paint: Record<string, unknown> = { ...layer.paint }
    for (const key of Object.keys(paint)) {
      if (key.endsWith('-color') && theme === 'dark') paint[key] = mapColors(paint[key], toBlue)
    }
    if (layer.id === 'background') paint['background-color'] = colors.background
    if (layer.id === 'water') paint['fill-color'] = colors.water
    return { ...layer, ...(layout ? { layout } : {}), paint } as typeof layer
  })

  const firstLabel = layers.find((layer) => layer.type === 'symbol')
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
  }
  const index = firstLabel ? layers.findIndex((layer) => layer.id === firstLabel.id) : layers.length
  layers.splice(index, 0, buildings)
  return { ...style, layers }
}
