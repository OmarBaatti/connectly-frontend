import { describe, expect, it } from 'vitest'
import { clusterElement, ownElement, personElement } from './elements'

describe('pin elements', () => {
  // MapLibre moves a pin by rewriting the transform of the element it is given, so that element must not animate or scale.
  it.each([
    ['a person', () => personElement({ id: 1, username: 'giulia' })],
    ['a group', () => clusterElement(4)],
  ])('keeps %s positioned by a bare element, with the hover effect on a button inside', (_, make) => {
    const anchor = make()

    expect(anchor.tagName).toBe('DIV')
    expect(anchor.className).not.toMatch(/transition|scale/)
    expect(anchor.firstElementChild?.tagName).toBe('BUTTON')
    expect(anchor.firstElementChild?.className).toMatch(/hover:scale/)
  })

  it('shows a person by their initial when they have no photo, and says who they are', () => {
    const element = personElement({ id: 1, username: 'giulia' })

    expect(element.textContent).toBe('G')
    expect(element.querySelector('button')?.getAttribute('aria-label')).toBe('giulia on the map')
    expect(element.dataset.pin).toBe('person')
  })

  it('uses the photo when there is one', () => {
    const element = personElement({ id: 1, username: 'giulia', profileImageUrl: 'http://x/y.png' })

    expect(element.querySelector('img')?.getAttribute('src')).toBe('http://x/y.png')
  })

  it('falls back to the initial when the photo cannot be loaded', () => {
    const element = personElement({ id: 1, username: 'giulia', profileImageUrl: 'http://x/broken.png' })

    element.querySelector('img')?.dispatchEvent(new Event('error'))

    expect(element.querySelector('img')).toBeNull()
    expect(element.textContent).toBe('G')
  })

  it('shows how many people a bubble holds, and grows with the number', () => {
    const few = clusterElement(3)
    const many = clusterElement(5000)

    expect(few.textContent).toBe('3')
    expect(many.textContent).toBe('5k')
    expect(few.querySelector('button')?.getAttribute('aria-label')).toBe('3 people, zoom in')
    expect(parseInt(many.querySelector('button')!.style.width)).toBeGreaterThan(parseInt(few.querySelector('button')!.style.width))
  })

  it('labels your own pin', () => {
    const element = ownElement('omar', undefined)

    expect(element.textContent).toContain('You')
    expect(element.dataset.pin).toBe('own')
  })
})
