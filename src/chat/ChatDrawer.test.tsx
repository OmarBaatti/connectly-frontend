import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import { ChatDrawer } from './ChatDrawer'
import { POLL_MS } from './useRoomChat'

const me = { id: 1, username: 'omar', role: 'USER' as const }
const italy = { code: 'IT', name: 'Italy', roomId: 5 }

const msg = (id: number, content: string, author = { id: 2, username: 'giulia' }) => ({
  id,
  roomId: 5,
  content,
  createdAt: '2026-11-03T10:00:00Z',
  author,
  reactions: [],
})

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** A fake backend with one room; `page` is what the newest-messages request returns. */
function backend(initial: ReturnType<typeof msg>[]) {
  const state = { page: initial, posted: [] as string[], fail: false }
  const fake = vi.fn(async (request: Request) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/reactions') return json(['👍', '❤️'])
    if (url.pathname === '/api/zones') return json({ globalRoomId: 1, countries: [] })
    if (url.pathname === '/api/rooms/5/messages' && request.method === 'GET') {
      if (state.fail) return json({ message: 'boom' }, 500)
      return json({ content: [...state.page].reverse(), hasMore: false })
    }
    if (url.pathname === '/api/rooms/5/messages' && request.method === 'POST') {
      const body = (await request.json()) as { content: string }
      state.posted.push(body.content)
      return json(msg(100 + state.posted.length, body.content, me), 201)
    }
    return json({ message: 'not found' }, 404)
  })
  vi.stubGlobal('fetch', fake)
  return state
}

function renderDrawer() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ChatDrawer />
    </QueryClientProvider>,
  )
}

describe('ChatDrawer', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('token', me)
    useZoneStore.setState({ selection: { level: 'country', country: italy }, hover: null, activeCountry: null })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('shows nothing while no zone is selected', () => {
    useZoneStore.setState({ selection: NO_SELECTION })
    renderDrawer()

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it('shows the messages of the selected country, oldest first', async () => {
    backend([msg(1, 'first'), msg(2, 'second')])
    renderDrawer()

    const list = await screen.findByRole('list', { name: 'Messages' })
    const texts = within(list).getAllByText(/first|second/).map((e) => e.textContent)
    expect(texts).toEqual(['first', 'second'])
    expect(screen.getByRole('heading', { name: 'Italy' })).toBeInTheDocument()
  })

  it('opens the chat of a selected subject, with its icon in the header', async () => {
    backend([msg(1, 'a chess message')])
    useZoneStore.setState({ selection: { level: 'subject', subject: { id: 9, name: 'Chess', roomId: 5, emoji: '♟️' } } })
    renderDrawer()

    expect(await screen.findByText('a chess message')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Chess' })).toBeInTheDocument()
    expect(screen.getByText('Subject chat')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Chess chat' })).toHaveTextContent('♟️')
  })

  it('says so when the room is empty', async () => {
    backend([])
    renderDrawer()

    expect(await screen.findByText(/Be the first to write in Italy/)).toBeInTheDocument()
  })

  it('posts a message and shows it at once', async () => {
    const state = backend([msg(1, 'first')])
    renderDrawer()
    await screen.findByText('first')

    await userEvent.type(screen.getByRole('textbox', { name: 'Message' }), 'ciao a tutti{Enter}')

    expect(await screen.findByText('ciao a tutti')).toBeInTheDocument()
    expect(state.posted).toEqual(['ciao a tutti'])
  })

  it('picks up new messages by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const state = backend([msg(1, 'first')])
    renderDrawer()
    await screen.findByText('first')

    state.page = [msg(1, 'first'), msg(2, 'arrived later')]
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS + 500)
    })

    expect(await screen.findByText('arrived later')).toBeInTheDocument()
  })

  it('offers to try again when the messages cannot be loaded', async () => {
    const state = backend([])
    state.fail = true
    renderDrawer()

    expect(await screen.findByText('The messages could not be loaded.')).toBeInTheDocument()
    state.fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText(/Be the first/)).toBeInTheDocument()
  })

  it('closes with the close button', async () => {
    backend([])
    renderDrawer()
    await screen.findByText(/Be the first/)

    await userEvent.click(screen.getByRole('button', { name: 'Close chat' }))

    expect(useZoneStore.getState().selection).toEqual(NO_SELECTION)
  })
})
