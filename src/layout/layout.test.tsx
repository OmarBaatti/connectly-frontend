import { act, render, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePeopleUi } from '../people/peopleUi'
import { useSocialUi } from '../social/socialUi'
import { useStatsUi } from '../stats/statsUi'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import { SheetLayout } from './SheetLayout'
import { NARROW_QUERY, useNarrow } from './useNarrow'

/** A screen whose width the test can change. */
function screen(initiallyNarrow: boolean) {
  let narrow = initiallyNarrow
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === NARROW_QUERY && narrow
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  window.matchMedia = globalThis.matchMedia
  return {
    resize(toNarrow: boolean) {
      narrow = toNarrow
      listeners.forEach((listener) => listener())
    },
  }
}

describe('useNarrow', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is true on a phone-sized screen and follows rotation and resizing', () => {
    const device = screen(true)
    const { result } = renderHook(() => useNarrow())
    expect(result.current).toBe(true)

    act(() => device.resize(false))
    expect(result.current).toBe(false)
  })
})

describe('SheetLayout', () => {
  beforeEach(() => {
    useZoneStore.setState({ selection: NO_SELECTION })
    usePeopleUi.setState({ open: true, profileId: null })
    useSocialUi.setState({ open: false, conversation: null })
    useStatsUi.setState({ open: false })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('on a phone, picking a place closes the people list so the chat is not hidden behind it', () => {
    screen(true)
    render(<SheetLayout />)

    act(() => useZoneStore.getState().select({ level: 'country', country: { code: 'IT', name: 'Italy', roomId: 5 } }))

    expect(usePeopleUi.getState().open).toBe(false)
  })

  it('on a phone, picking a place closes the inbox too, but leaves the statistics open', () => {
    screen(true)
    useSocialUi.setState({ open: true })
    useStatsUi.setState({ open: true })
    usePeopleUi.setState({ open: false })
    render(<SheetLayout />)

    act(() => useZoneStore.getState().select({ level: 'global' }))

    expect(useSocialUi.getState().open).toBe(false)
    expect(useStatsUi.getState().open).toBe(true)
  })

  it('on a wide screen nothing is closed', () => {
    screen(false)
    render(<SheetLayout />)

    act(() => useZoneStore.getState().select({ level: 'global' }))

    expect(usePeopleUi.getState().open).toBe(true)
  })

  it('clearing the selection does not close anything', () => {
    screen(true)
    useZoneStore.setState({ selection: { level: 'global' } })
    render(<SheetLayout />)

    act(() => useZoneStore.getState().select(NO_SELECTION))

    expect(usePeopleUi.getState().open).toBe(true)
  })
})
