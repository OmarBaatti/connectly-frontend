import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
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

  it('filters with the chips', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')

    await userEvent.click(screen.getByRole('button', { name: 'Near me' }))
    await vi.waitFor(() => expect(requests.some((p) => p.get('scope') === 'NEARBY')).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    await vi.waitFor(() => expect(requests.some((p) => p.get('scope') === 'FRIENDS')).toBe(true))
    await userEvent.click(screen.getByRole('button', { name: 'Online' }))
    await vi.waitFor(() => expect(requests.some((p) => p.get('scope') === 'ONLINE')).toBe(true))
    expect(screen.getByRole('button', { name: 'Online' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('needs a selected zone for the zone filter, and follows the selection', async () => {
    const { requests } = backend(() => json(page([giulia])))
    renderPanel()
    await screen.findByText('1 person')
    expect(screen.getByRole('button', { name: 'In this zone' })).toBeDisabled()

    useZoneStore.setState({ selection: { level: 'country', country: { code: 'IT', name: 'Italy', roomId: 1 } } })
    await userEvent.click(await screen.findByRole('button', { name: 'In Italy' }))
    await vi.waitFor(() => expect(requests.some((p) => p.get('scope') === 'ZONE' && p.get('countryCode') === 'IT' && !p.get('regionCode'))).toBe(true))

    useZoneStore.setState({
      selection: { level: 'region', country: { code: 'IT', name: 'Italy', roomId: 1 }, region: { code: 'IT-lazio', name: 'Lazio', roomId: 2 } },
    })
    await screen.findByRole('button', { name: 'In Lazio' })
    await vi.waitFor(() => expect(requests.some((p) => p.get('regionCode') === 'IT-lazio')).toBe(true))
  })

  it('says why a list is empty', async () => {
    backend(() => json(page([])))
    renderPanel()
    expect(await screen.findByText('No one to show.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Friends' }))
    expect(await screen.findByText('You have no friends here yet.')).toBeInTheDocument()
  })

  it('explains that "near me" needs a location and links to the setting', async () => {
    backend((params) => (params.get('scope') === 'NEARBY' ? json({ message: 'Set your location before searching for people nearby' }, 400) : json(page([giulia]))))
    renderPanel()
    await screen.findByText('1 person')

    await userEvent.click(screen.getByRole('button', { name: 'Near me' }))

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

  it('closes with its button', async () => {
    backend(() => json(page([])))
    renderPanel()
    await screen.findByText('No one to show.')

    await userEvent.click(screen.getByRole('button', { name: 'Close people list' }))

    expect(usePeopleUi.getState().open).toBe(false)
  })
})
