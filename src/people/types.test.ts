import { describe, expect, it } from 'vitest'
import { placeOf, toPerson } from './types'

describe('toPerson', () => {
  it('turns the nulls the server sends into undefined', () => {
    // This is what the API really sends for someone who shares nothing: every optional field is null.
    const raw = JSON.parse(
      '{"id":4,"username":"anna","firstName":"Anna","profileImageUrl":null,"countryCode":null,"countryName":null,"regionName":null,"latitude":null,"longitude":null,"distanceKm":null,"online":false,"relationship":"NONE"}',
    )

    const person = toPerson(raw)

    expect(person.distanceKm).toBeUndefined()
    expect(person.countryName).toBeUndefined()
    expect(person.profileImageUrl).toBeUndefined()
    expect(person.latitude).toBeUndefined()
  })

  it('fills in what is missing', () => {
    expect(toPerson({})).toMatchObject({ id: 0, username: '?', online: false, relationship: 'NONE' })
  })
})

describe('placeOf', () => {
  it('joins region and country, or gives nothing', () => {
    expect(placeOf({ regionName: 'Lazio', countryName: 'Italy' })).toBe('Lazio, Italy')
    expect(placeOf({ countryName: 'Italy' })).toBe('Italy')
    expect(placeOf({})).toBe('')
  })
})
