import type { StyleSpecification } from 'maplibre-gl'
import { describe, expect, it } from 'vitest'
import { parseColor, themedStyle, toBlue } from './style'

describe('parseColor', () => {
  it('reads the notations used by the map styles', () => {
    expect(parseColor('#fff')?.rgb).toEqual([255, 255, 255])
    expect(parseColor('#102030')?.rgb).toEqual([16, 32, 48])
    expect(parseColor('rgb(27 ,27 ,29)')?.rgb).toEqual([27, 27, 29])
    expect(parseColor('rgba(10, 20, 30, 0.5)')).toEqual({ rgb: [10, 20, 30], alpha: 0.5 })
    expect(parseColor('hsl(0,0%,100%)')?.rgb).toEqual([255, 255, 255])
    expect(parseColor('hsl(120, 100%, 25%)')?.rgb).toEqual([0, 128, 0])
  })

  it('returns null for anything else instead of throwing', () => {
    expect(parseColor('not a colour')).toBeNull()
    expect(parseColor('rgb(1,2)')).toBeNull()
    expect(parseColor('rgb(a,b,c)')).toBeNull()
  })
})

describe('toBlue', () => {
  it('keeps the order of brightness and the transparency', () => {
    const channel = (c: string) => parseColor(c)!.rgb[2]
    expect(channel(toBlue('rgb(20,20,20)'))).toBeLessThan(channel(toBlue('rgb(200,200,200)')))
    expect(parseColor(toBlue('rgba(255,255,255,0.4)'))?.alpha).toBe(0.4)
  })

  it('leaves non-colours alone', () => {
    expect(toBlue('hello')).toBe('hello')
  })
})

describe('themedStyle', () => {
  const base = {
    version: 8,
    sources: { openmaptiles: { type: 'vector', url: 'x' } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': 'rgb(12,12,12)' } },
      { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': 'rgb(27,27,29)' } },
      { id: 'label', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', paint: { 'text-color': '#fff' } },
    ],
  } as unknown as StyleSpecification

  it('gives the globe a glow in each theme', () => {
    const dark = themedStyle(base, 'dark').sky
    const light = themedStyle(base, 'light').sky
    expect(dark?.['horizon-color']).toBeTruthy()
    expect(light?.['horizon-color']).toBeTruthy()
    expect(dark?.['horizon-color']).not.toBe(light?.['horizon-color'])
  })

  it('puts the 3D buildings below the labels', () => {
    const ids = themedStyle(base, 'dark').layers.map((l) => l.id)
    expect(ids.indexOf('buildings-3d')).toBe(ids.indexOf('label') - 1)
  })

  it('labels places with their English name when there is one', () => {
    const withLabel = {
      ...base,
      layers: [{ id: 'place', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', layout: { 'text-field': '{name}' }, paint: {} }],
    } as unknown as StyleSpecification
    const label = themedStyle(withLabel, 'dark').layers.find((l) => l.id === 'place') as unknown as {
      layout: Record<string, unknown>
    }
    expect(JSON.stringify(label.layout['text-field'])).toContain('name:en')
  })

  it('replaces the stock borders with its own country and region borders in both themes', () => {
    const stock = {
      ...base,
      layers: [
        ...(base.layers as unknown as object[]),
        { id: 'boundary_3', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary', minzoom: 8 },
      ],
    } as unknown as StyleSpecification

    for (const theme of ['dark', 'light'] as const) {
      const ids = themedStyle(stock, theme).layers.map((l) => l.id)
      expect(ids).not.toContain('boundary_3')
      expect(ids).toContain('region-borders')
      expect(ids).toContain('country-borders')
    }
  })

  it('keeps roads and their names for close zoom levels only', () => {
    const withRoads = {
      ...base,
      layers: [
        { id: 'motorway', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 6, paint: {} },
        { id: 'path', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: {} },
        { id: 'rail', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 13, paint: {} },
      ],
    } as unknown as StyleSpecification
    const minzoom = (id: string) => themedStyle(withRoads, 'dark').layers.find((l) => l.id === id)?.minzoom

    expect(minzoom('motorway')).toBe(10)
    expect(minzoom('path')).toBe(10)
    expect(minzoom('rail')).toBe(13)
  })

  it('does not change the style it is given', () => {
    themedStyle(base, 'dark')
    expect(base.layers).toHaveLength(3)
  })

  it('uses its own water and background colours in each theme', () => {
    const waterColor = (theme: 'dark' | 'light') =>
      (themedStyle(base, theme).layers[1] as unknown as { paint: Record<string, string> }).paint['fill-color']
    expect(waterColor('dark')).not.toBe(waterColor('light'))
  })
})
