import { describe, expect, it } from 'vitest'
import { NO_SELECTION, nextSelection, roomOf, type Selection, type Zone } from './selection'

const italy: Zone = { code: 'IT', name: 'Italy', roomId: 10 }
const france: Zone = { code: 'FR', name: 'France', roomId: 20 }
const lazio: Zone = { code: 'IT-lazio', name: 'Lazio', roomId: 11 }
const tuscany: Zone = { code: 'IT-tuscany', name: 'Tuscany', roomId: 12 }

const inItaly: Selection = { level: 'country', country: italy }
const inLazio: Selection = { level: 'region', country: italy, region: lazio }

describe('nextSelection', () => {
  it('does nothing on the ocean', () => {
    expect(nextSelection(inItaly, {})).toBeNull()
    expect(nextSelection(NO_SELECTION, {})).toBeNull()
  })

  it('opens the country chat on the first click in a country', () => {
    expect(nextSelection(NO_SELECTION, { country: italy })).toEqual(inItaly)
    expect(nextSelection({ level: 'global' }, { country: italy, region: lazio })).toEqual(inItaly)
  })

  it('opens the country chat first even when the click lands on a region of another country', () => {
    expect(nextSelection({ level: 'country', country: france }, { country: italy, region: lazio })).toEqual(inItaly)
    expect(nextSelection({ level: 'region', country: france, region: { ...lazio, code: 'FR-x' } }, { country: italy, region: lazio })).toEqual(inItaly)
  })

  it('opens the region chat when a region of the selected country is clicked', () => {
    expect(nextSelection(inItaly, { country: italy, region: lazio })).toEqual(inLazio)
  })

  it('goes back to the country when the selected region is clicked again', () => {
    expect(nextSelection(inLazio, { country: italy, region: lazio })).toEqual(inItaly)
  })

  it('moves straight to another region of the same country', () => {
    expect(nextSelection(inLazio, { country: italy, region: tuscany })).toEqual({ level: 'region', country: italy, region: tuscany })
  })

  it('cycles country, region, country on repeated clicks', () => {
    const hit = { country: italy, region: lazio }
    const first = nextSelection(NO_SELECTION, hit)!
    const second = nextSelection(first, hit)!
    const third = nextSelection(second, hit)!
    expect([first.level, second.level, third.level]).toEqual(['country', 'region', 'country'])
  })

  it('selects the country in a country with no regions, wherever you click', () => {
    expect(nextSelection(inItaly, { country: italy })).toEqual(inItaly)
    expect(nextSelection(NO_SELECTION, { country: france })).toEqual({ level: 'country', country: france })
  })
})

describe('subjects', () => {
  const chess = { id: 9, name: 'Chess', roomId: 90 }

  it('a subject chat is not in any country, so the next click on a country opens that country', () => {
    const subject: Selection = { level: 'subject', subject: chess }

    expect(nextSelection(subject, { country: italy })).toEqual(inItaly)
    expect(nextSelection(subject, { country: italy, region: lazio })).toEqual(inItaly)
    expect(nextSelection(subject, {})).toBeNull()
  })

  it('opens the subject room', () => {
    expect(roomOf({ level: 'subject', subject: chess }, 1)).toBe(90)
  })
})

describe('roomOf', () => {
  it('gives the room each level opens', () => {
    expect(roomOf(NO_SELECTION, 1)).toBeUndefined()
    expect(roomOf({ level: 'global' }, 1)).toBe(1)
    expect(roomOf(inItaly, 1)).toBe(10)
    expect(roomOf(inLazio, 1)).toBe(11)
  })
})
