import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import { PeoplePanel } from './PeoplePanel'
import { usePeopleUi } from './peopleUi'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const giulia = { id: 2, username: 'giulia', firstName: 'Giulia', countryName: 'Italy', regionName: 'Lazio', distanceKm: 12.4, online: true, relationship: 'FRIENDS' }
const marco = { id: 3, username: 'marco', firstName: 'Marco', online: false, relationship: 'NONE' }

function page(content: unknown[], pageIndex = 0, totalPages = 1, total = content.length) {
  return { content, page: pageIndex, size: 20, totalElements: total, totalPages }
}

/** A fake backend: `respond` decides the answer to each people request from its query parameters. */
function backend(respond: (params: URLSearchParams) => Response, profile: Record<string, unknown> = {}) {
  const requests: URLSearchParams[] = []
  const posts: { path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === '/api/people') {
        requests.push(url.searchParams)
        return respond(url.searchParams)
      }
      if (url.pathname === '/api/zones') return json({ globalRoomId: 1, countries: [{ code: 'FR', name: 'France', roomId: 6 }, { code: 'IT', name: 'Italy', roomId: 5 }] })
      if (url.pathname === '/api/zones/countries/IT/regions') return json([{ code: 'IT-lazio', name: 'Lazio', roomId: 7 }])
      if (url.pathname === '/api/categories') return json([{ id: 11, name: 'Chess', roomId: 70, emoji: '♟️' }, { id: 12, name: 'Hiking', roomId: 71, emoji: '🥾' }])
      if (url.pathname.startsWith('/api/users/') && request.method === 'GET') return json({ id: 3, username: 'marco', firstName: 'Marco', role: 'USER', registeredAt: '2026-01-05T10:00:00Z', online: false, relationship: 'NONE', ...profile })
      if (request.method === 'POST') {
        posts.push({ path: url.pathname, body: await request.json() })
        return json({ id: 1 }, 201)
      }
      return json({ message: 'not found' }, 404)
    }),
  )
  return { requests, posts }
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

describe('PeoplePanel', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
    usePeopleUi.setState({ open: true, profileId: null })
    useZoneStore.setState({ selection: NO_SELECTION })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('shows nothing while closed', () => {
    usePeopleUi.setState({ open: false })
    backend(() => json(page([])))
    renderPanel()

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('lists people with their place, distance, friend badge and online dot', async () => {
    backend(() => json(page([giulia, marco])))
    renderPanel()

    const list = await screen.findByRole('list', { name: 'People list' })
    const row = within(list).getByRole('button', { name: /giulia/ })
    expect(row).toHaveTextContent('Lazio, Italy')
    expect(row).toHaveTextContent('12 km')
    expect(row).toHaveTextContent('Friend')
    expect(within(row).getByRole('img', { name: 'Online' })).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: /marco/ })).toHaveTextContent('Location not shared')
    expect(screen.getByText('2 people')).toBeInTheDocument()
  })

  it('searches by name once typing pauses', async () => {
    const { requests } = backend((params) => json(page(params.get('q') === 'giu' ? [giulia] : [giulia, marco])))
    renderPanel()
    await screen.findByText('2 people')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search people' }), 'giu')

    expect(await screen.findByText('1 person')).toBeInTheDocument()
    expect(requests.some((p) => p.get('q') === 'giu')).toBe(true)
    // It did not ask once per keystroke.
    expect(requests.filter((p) => p.get('q') === 'g' || p.get('q') === 'gi')).toHaveLength(0)
  })

  const open = () => userEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  const last = (requests: URLSearchParams[]) => requests[requests.length - 1]

  it('hides the filters until asked, and counts the ones that are on', async () => {
    backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    expect(screen.queryByRole('form', { name: 'Filters' })).not.toBeInTheDocument()

    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    await userEvent.click(screen.getByRole('button', { name: 'Online now' }))

    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveTextContent('2')
  })

  it('combines friends and online with the rest in one request', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')

    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    await userEvent.click(screen.getByRole('button', { name: 'Online now' }))

    await vi.waitFor(() => {
      const p = last(requests)
      expect(p.get('friendsOnly')).toBe('true')
      expect(p.get('onlineOnly')).toBe('true')
    })
    expect(screen.getByRole('button', { name: 'Online now' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('filters by country, then by one of its regions, and drops the region when the country changes', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    await open()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'Italy')
    await vi.waitFor(() => expect(last(requests).get('countryCode')).toBe('IT'))
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Region' }), 'Lazio')
    await vi.waitFor(() => expect(last(requests).get('regionCode')).toBe('IT-lazio'))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'Any country')
    // Back to the unfiltered list, which is already known, so it is shown without asking again.
    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveValue('')
    expect(screen.queryByRole('combobox', { name: 'Region' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Filters/ })).not.toHaveTextContent('1')
  })

  it('filters by a distance in kilometres', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    await open()
    const slider = screen.getByRole('slider', { name: 'Distance' })
    expect(screen.getByText(/Any distance/)).toBeInTheDocument()

    fireEvent.change(slider, { target: { value: '4' } })

    await vi.waitFor(() => expect(last(requests).get('maxDistanceKm')).toBe('100'))
    expect(screen.getByText(/Within 100 km/)).toBeInTheDocument()
    fireEvent.change(slider, { target: { value: '0' } })
    expect(screen.getByText(/Any distance/)).toBeInTheDocument()
  })

  it('filters by interests, any of the chosen ones', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    await open()

    await userEvent.click(await screen.findByRole('button', { name: /Chess/ }))
    await userEvent.click(screen.getByRole('button', { name: /Hiking/ }))

    await vi.waitFor(() => expect(last(requests).getAll('interests').sort()).toEqual(['11', '12']))
    await userEvent.click(screen.getByRole('button', { name: /Chess/ }))
    await vi.waitFor(() => expect(last(requests).getAll('interests')).toEqual(['12']))
  })

  it('clears every filter but keeps the name that was typed', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search people' }), 'giu')
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    await vi.waitFor(() => expect(last(requests).get('friendsOnly')).toBe('true'))

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

    await vi.waitFor(() => expect(last(requests).get('friendsOnly')).toBeNull())
    expect(last(requests).get('q')).toBe('giu')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('says why a list is empty', async () => {
    backend(() => json(page([])))
    renderPanel()
    expect(await screen.findByText('No one to show.')).toBeInTheDocument()

    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    expect(await screen.findByText('No one matches these filters. Try relaxing one.')).toBeInTheDocument()
  })

  it('explains that a distance needs a location and links to the setting', async () => {
    backend((params) => (params.get('maxDistanceKm') ? json({ message: 'Set your location before searching for people nearby' }, 400) : json(page([giulia]))))
    renderPanel()
    await screen.findByText('1 person')
    await open()

    fireEvent.change(screen.getByRole('slider', { name: 'Distance' }), { target: { value: '2' } })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Set your location before searching')
    expect(within(alert).getByRole('link', { name: 'Set your location' })).toHaveAttribute('href', '/settings/location')
  })

  it('loads more people on request', async () => {
    const { requests } = backend((params) => (params.get('page') === '1' ? json(page([marco], 1, 2, 2)) : json(page([giulia], 0, 2, 2))))
    renderPanel()
    await screen.findByText('2 people')
    expect(screen.queryByRole('button', { name: /marco/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))

    expect(await screen.findByRole('button', { name: /marco/ })).toBeInTheDocument()
    expect(requests.some((p) => p.get('page') === '1')).toBe(true)
  })

  it('opens a person\'s card, sends a friend request, and goes back to the list', async () => {
    const { posts } = backend(() => json(page([marco])))
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: /marco/ }))
    expect(await screen.findByRole('heading', { name: 'marco' })).toBeInTheDocument()
    expect(screen.getByText('Offline')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add friend' }))

    await vi.waitFor(() => expect(posts).toEqual([{ path: '/api/friends/requests', body: { userId: 3 } }]))
    await userEvent.click(screen.getByRole('button', { name: '← People' }))
    expect(await screen.findByRole('list', { name: 'People list' })).toBeInTheDocument()
  })

  it('shows how you are connected on the card', async () => {
    backend(() => json(page([marco])), { relationship: 'REQUEST_RECEIVED', online: true })
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: /marco/ }))

    expect(await screen.findByText('marco wants to be your friend.')).toBeInTheDocument()
    expect(screen.getByText('Online now')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add friend' })).not.toBeInTheDocument()
  })

  it('offers a Message button on the card', async () => {
    backend(() => json(page([marco])), { canMessage: true })
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: /marco/ }))

    expect(await screen.findByRole('button', { name: 'Message' })).toBeInTheDocument()
  })

  it('says so, instead of offering a message, when the person only accepts messages from friends', async () => {
    backend(() => json(page([marco])), { canMessage: false })
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: /marco/ }))

    expect(await screen.findByText('marco only accepts messages from friends.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Message' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add friend' })).toBeInTheDocument()
  })

  it('closes with its button', async () => {
    backend(() => json(page([])))
    renderPanel()
    await screen.findByText('No one to show.')

    await userEvent.click(screen.getByRole('button', { name: 'Close people list' }))

    expect(usePeopleUi.getState().open).toBe(false)
  })
})
