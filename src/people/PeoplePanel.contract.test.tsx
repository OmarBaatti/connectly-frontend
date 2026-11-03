import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import everyone from './fixtures/people-all.json'
import nearby from './fixtures/people-nearby.json'
import placedProfile from './fixtures/profile-placed.json'
import unplacedProfile from './fixtures/profile-unplaced.json'
import { PeoplePanel } from './PeoplePanel'
import { usePeopleUi } from './peopleUi'

/**
 * These replay responses captured from the real backend (see fixtures/), exactly as they came: a person who shares
 * nothing has `null` for every optional field, not a missing one. A hand-written test answer would have left those
 * out, which is how a crash on a null distance got past the other tests.
 */
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

function backend(profile: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === '/api/people') return json(url.searchParams.get('maxDistanceKm') ? nearby : everyone)
      if (url.pathname.startsWith('/api/users/')) return json(profile)
      return json({})
    }),
  )
}

function renderPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PeoplePanel />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PeoplePanel with real backend responses', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
    usePeopleUi.setState({ open: true, profileId: null })
    useZoneStore.setState({ selection: NO_SELECTION })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('lists everyone, including people who share no place', async () => {
    backend(unplacedProfile)
    renderPanel()

    const list = await screen.findByRole('list', { name: 'People list' })
    expect(within(list).getAllByRole('button')).toHaveLength(everyone.content.length)
    expect(screen.getByText(`${everyone.totalElements} people`)).toBeInTheDocument()
  })

  it('shows distances when filtering by distance', async () => {
    backend(placedProfile)
    renderPanel()
    await screen.findByRole('list', { name: 'People list' })

    await userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    fireEvent.change(screen.getByRole('slider', { name: 'Distance' }), { target: { value: '5' } })

    const first = (await screen.findAllByText(/ km$/))[0]
    expect(first).toBeInTheDocument()
  })

  it('opens the card of someone who shares no place', async () => {
    backend(unplacedProfile)
    renderPanel()

    const name = unplacedProfile.username
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(name) }))

    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show on map' })).not.toBeInTheDocument()
  })

  it('opens the card of someone with a pin, with a way to show it on the map', async () => {
    backend(placedProfile)
    usePeopleUi.setState({ profileId: placedProfile.id })
    const { useMapStore } = await import('../map/mapStore')
    useMapStore.setState({ map: { flyTo: vi.fn() } as never })
    renderPanel()

    expect(await screen.findByRole('heading', { name: placedProfile.username })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show on map' })).toBeInTheDocument()
  })
})
