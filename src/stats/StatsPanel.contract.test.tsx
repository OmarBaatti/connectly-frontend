import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import activity from './fixtures/activity.json'
import countries from './fixtures/countries.json'
import me from './fixtures/me.json'
import peopleTop from './fixtures/people-top.json'
import roomsTop from './fixtures/rooms-top.json'
import { StatsPanel } from './StatsPanel'
import { useStatsUi } from './statsUi'

/** Replays responses captured from the real backend (see fixtures/), exactly as they came. */
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

const ITALY = countries.find((c) => c.code === 'IT')!
const ITALY_ROOM = 77

function backend() {
  const asked: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      asked.push(url.pathname + url.search)
      const { pathname } = url
      if (pathname === '/api/zones') return json({ globalRoomId: 1, countries: [{ code: 'IT', name: 'Italy', roomId: ITALY_ROOM }] })
      if (pathname.endsWith('/activity')) return json(activity)
      if (pathname === '/api/stats/countries') return json(countries)
      if (pathname === '/api/stats/rooms/top') return json(roomsTop)
      if (pathname === '/api/stats/users/top') return json(peopleTop)
      if (pathname === '/api/stats/me') return json(me)
      return json({})
    }),
  )
  return asked
}

function renderPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StatsPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StatsPanel with real backend responses', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
    useStatsUi.setState({ open: true, tab: 'here' })
    useZoneStore.setState({ selection: { level: 'global' } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('shows the chart and the numbers of the selected chat', async () => {
    backend()
    renderPanel()

    const total = activity.reduce((sum, d) => sum + d.messages, 0)
    expect(await screen.findByRole('img', { name: new RegExp(`Messages per day in Global chat: ${total} messages`) })).toBeInTheDocument()
    expect(screen.getByText('Messages, 30 days').closest('div')).toHaveTextContent(String(total))
    expect(screen.getByText('Busiest day').closest('div')).not.toHaveTextContent('—')
  })

  it('asks for the room of the selection and for the chosen period', async () => {
    const asked = backend()
    renderPanel()
    await screen.findByRole('img')

    await userEvent.click(screen.getByRole('button', { name: '7 days' }))

    await waitFor(() => expect(asked).toContain('/api/stats/rooms/1/activity?days=7'))
  })

  it('adds the community numbers of a country', async () => {
    backend()
    useZoneStore.setState({ selection: { level: 'country', country: { code: 'IT', name: 'Italy', roomId: ITALY_ROOM } } })
    renderPanel()

    const community = await screen.findByRole('region', { name: 'Community' })
    expect(within(community).getByText('People who show a place').closest('div')).toHaveTextContent(String(ITALY.users))
  })

  it('asks the user to pick a place when nothing is selected', async () => {
    backend()
    useZoneStore.setState({ selection: NO_SELECTION })
    renderPanel()

    expect(await screen.findByText(/Click a country or region/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show the global numbers' }))
    expect(useZoneStore.getState().selection).toEqual({ level: 'global' })
  })

  it('ranks countries, chats and people in the community tab', async () => {
    backend()
    renderPanel()

    await userEvent.click(screen.getByRole('tab', { name: 'Community' }))

    const countryList = await screen.findByRole('list', { name: 'Biggest countries' })
    expect(within(countryList).getAllByRole('listitem')).toHaveLength(countries.length)
    const rooms = await screen.findByRole('list', { name: 'Most active chats' })
    expect(within(rooms).getAllByRole('listitem')).toHaveLength(roomsTop.length)
    const people = await screen.findByRole('list', { name: 'Most active people' })
    expect(within(people).getAllByRole('listitem')).toHaveLength(peopleTop.length)
  })

  it('shows my own numbers', async () => {
    backend()
    renderPanel()

    await userEvent.click(screen.getByRole('tab', { name: 'Me' }))

    const tile = (await screen.findByText('Chat messages')).closest('div')
    expect(tile).toHaveTextContent(String(me.roomMessages))
    expect(screen.getByRole('list', { name: 'Your favourite chats' })).toHaveTextContent('Global')
    expect(screen.queryByRole('group', { name: 'Period' })).not.toBeInTheDocument()
  })

  it('renders nothing while closed', () => {
    backend()
    useStatsUi.setState({ open: false })
    renderPanel()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})
