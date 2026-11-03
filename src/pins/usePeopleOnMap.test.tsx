import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { MIN_REFRESH_MS, usePeopleOnMap } from './usePeopleOnMap'

const people = [
  { id: 1, username: 'a', profileImageUrl: null, latitude: 41.9, longitude: 12.5 },
  { id: 2, username: 'b', profileImageUrl: 'http://x/b.png', latitude: 35.6, longitude: 139.7 },
]

/** A map that can be told it stopped moving. */
function fakeMap() {
  const handlers = new Set<() => void>()
  return {
    map: { on: (_: string, h: () => void) => handlers.add(h), off: (_: string, h: () => void) => handlers.delete(h) } as unknown as MapLibreMap,
    moved: () => handlers.forEach((h) => h()),
  }
}

function setup() {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(new URL(request.url).pathname)
      return new Response(JSON.stringify(people), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { calls, wrapper }
}

describe('usePeopleOnMap', () => {
  beforeEach(() => {
    useSession.getState().setSession('t', { id: 99, username: 'me' })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('fetches everyone once and builds the grouping from it', async () => {
    const { calls, wrapper } = setup()
    const { map } = fakeMap()

    const { result } = renderHook(() => usePeopleOnMap(map), { wrapper })

    await waitFor(() => expect(result.current.loaded).toBe(true))
    expect(calls).toEqual(['/api/map/people'])
    expect(result.current.index).not.toBeNull()
  })

  it('does not ask again when the map moves soon after', async () => {
    const { calls, wrapper } = setup()
    const { map, moved } = fakeMap()
    const { result } = renderHook(() => usePeopleOnMap(map), { wrapper })
    await waitFor(() => expect(result.current.loaded).toBe(true))

    moved()
    moved()

    await new Promise((r) => setTimeout(r, 50))
    expect(calls).toHaveLength(1)
  })

  it(`asks again when the map moves and the answer is older than ${MIN_REFRESH_MS / 1000} seconds`, async () => {
    const { calls, wrapper } = setup()
    const { map, moved } = fakeMap()
    const { result } = renderHook(() => usePeopleOnMap(map), { wrapper })
    await waitFor(() => expect(result.current.loaded).toBe(true))

    const realNow = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(realNow + MIN_REFRESH_MS + 1)
    moved()

    await waitFor(() => expect(calls).toHaveLength(2))
    vi.restoreAllMocks()
  })

  it('never polls by itself: without movement nothing is requested again', async () => {
    const { calls, wrapper } = setup()
    const { map } = fakeMap()
    const { result } = renderHook(() => usePeopleOnMap(map), { wrapper })
    await waitFor(() => expect(result.current.loaded).toBe(true))

    await new Promise((r) => setTimeout(r, 100))

    expect(calls).toHaveLength(1)
  })
})
