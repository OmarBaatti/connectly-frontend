import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import friends from './fixtures/friends.json'
import inbox from './fixtures/inbox-unread.json'
import messages from './fixtures/messages.json'
import incoming from './fixtures/requests-incoming.json'
import outgoing from './fixtures/requests-outgoing.json'
import unread from './fixtures/summary-unread.json'
import { InboxPanel } from './InboxPanel'
import { useSocialUi } from './socialUi'

/** Replays responses captured from the real backend (see fixtures/), exactly as they came. */
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
const noContent = () => new Response(null, { status: 204 })

interface Call {
  method: string
  path: string
}

function backend(summary: unknown = unread) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      const { pathname } = url
      calls.push({ method: request.method, path: pathname })
      if (pathname === '/api/notifications/summary') return json(summary)
      if (pathname === '/api/conversations') return json(request.method === 'POST' ? inbox.content[0] : inbox)
      if (pathname.endsWith('/messages') && request.method === 'GET') return json({ content: messages.content, nextBefore: null, hasMore: false })
      if (pathname.endsWith('/messages')) return json(messages.content[0])
      if (pathname.endsWith('/read')) return noContent()
      if (pathname === '/api/friends') return json(friends)
      if (pathname === '/api/friends/requests') return json(url.searchParams.get('direction') === 'OUTGOING' ? outgoing : incoming)
      if (pathname.endsWith('/accept')) return json(incoming.content[0])
      if (request.method === 'DELETE') return noContent()
      if (pathname === '/api/reactions') return json([])
      return json({})
    }),
  )
  return calls
}

function renderPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <InboxPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('InboxPanel with real backend responses', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'ann' })
    useSocialUi.setState({ open: true, tab: 'messages', conversation: null })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('lists conversations with what is unread and the last message', async () => {
    backend()
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Conversations' })
    const row = within(list).getByRole('button', { name: new RegExp(`${inbox.content[0].with.username}, 2 unread`) })
    expect(row).toHaveTextContent('Are you there?')
  })

  it('shows the unread numbers on the tabs', async () => {
    backend({ ...unread, incomingFriendRequests: 3 })
    renderPanel()

    await waitFor(() => expect(screen.getByRole('tab', { name: /Messages/ })).toHaveTextContent('2'))
    expect(screen.getByRole('tab', { name: /Requests/ })).toHaveTextContent('3')
  })

  it('opens a conversation, shows its messages, and marks it read once', async () => {
    const calls = backend()
    renderPanel()

    await userEvent.click(await screen.findByRole('button', { name: /2 unread/ }))

    expect(await screen.findByRole('list', { name: 'Messages' })).toHaveTextContent('Are you there?')
    await waitFor(() => expect(calls.filter((c) => c.path.endsWith('/read'))).toHaveLength(1))
    expect(calls).toContainEqual({ method: 'POST', path: `/api/conversations/${inbox.content[0].id}/read` })
  })

  it('sends a message into the open conversation', async () => {
    const calls = backend()
    renderPanel()
    await userEvent.click(await screen.findByRole('button', { name: /2 unread/ }))

    await userEvent.type(await screen.findByLabelText('Message'), 'Yes, here{Enter}')

    await waitFor(() => expect(calls).toContainEqual({ method: 'POST', path: `/api/conversations/${inbox.content[0].id}/messages` }))
  })

  it('goes back to the list from a conversation', async () => {
    backend()
    renderPanel()
    await userEvent.click(await screen.findByRole('button', { name: /2 unread/ }))

    await userEvent.click(await screen.findByRole('button', { name: /← Messages/ }))

    expect(await screen.findByRole('list', { name: 'Conversations' })).toBeInTheDocument()
  })

  it('accepts a received friend request', async () => {
    const calls = backend()
    useSocialUi.setState({ tab: 'requests' })
    renderPanel()

    const received = await screen.findByRole('region', { name: 'Received requests' })
    await userEvent.click(within(received).getByRole('button', { name: 'Accept' }))

    await waitFor(() => expect(calls).toContainEqual({ method: 'POST', path: `/api/friends/requests/${incoming.content[0].id}/accept` }))
  })

  it('declines a received request and cancels a sent one', async () => {
    const calls = backend()
    useSocialUi.setState({ tab: 'requests' })
    renderPanel()

    await userEvent.click(within(await screen.findByRole('region', { name: 'Received requests' })).getByRole('button', { name: 'Decline' }))
    await userEvent.click(within(await screen.findByRole('region', { name: 'Sent requests' })).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(calls).toContainEqual({ method: 'DELETE', path: `/api/friends/requests/${incoming.content[0].id}` })
      expect(calls).toContainEqual({ method: 'DELETE', path: `/api/friends/requests/${outgoing.content[0].id}` })
    })
  })

  it('lists friends and starts a conversation with one', async () => {
    const calls = backend()
    useSocialUi.setState({ tab: 'friends' })
    renderPanel()

    const list = await screen.findByRole('list', { name: 'Friends' })
    await userEvent.click(within(list).getByRole('button', { name: 'Message' }))

    await waitFor(() => expect(calls).toContainEqual({ method: 'POST', path: '/api/conversations' }))
    expect(await screen.findByLabelText('Message')).toBeInTheDocument()
  })

  it('asks twice before removing a friend', async () => {
    const calls = backend()
    useSocialUi.setState({ tab: 'friends' })
    renderPanel()
    const list = await screen.findByRole('list', { name: 'Friends' })

    await userEvent.click(within(list).getByRole('button', { name: /Remove .* from friends/ }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await userEvent.click(within(list).getByRole('button', { name: 'Confirm' }))

    await waitFor(() => expect(calls).toContainEqual({ method: 'DELETE', path: `/api/friends/${friends.content[0].user.id}` }))
  })

  it('tells a muted user until when', async () => {
    backend({ ...unread, mutedUntil: '2030-01-01T12:00:00Z' })
    renderPanel()

    expect(await screen.findByText(/You are muted until/)).toBeInTheDocument()
  })

  it('renders nothing while closed', () => {
    backend()
    useSocialUi.setState({ open: false })
    renderPanel()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })
})
