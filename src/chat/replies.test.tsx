import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { Composer } from './Composer'
import { MessageItem } from './MessageItem'
import { RoomChat } from './RoomChat'
import { toMessage, type ChatMessage } from './types'

const message = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 10,
  content: 'Yes, count me in',
  createdAt: '2026-11-03T10:00:00Z',
  author: { id: 2, username: 'bob' },
  reactions: [],
  ...over,
})

const noop = async () => {}
const item = (m: ChatMessage, extra: { onReply?: () => void; onJumpTo?: (id: number) => void } = {}) =>
  render(<ul><MessageItem message={m} mine={false} canDelete={false} reactions={[]} onEdit={noop} onDelete={noop} onReact={noop} onReport={noop} {...extra} /></ul>)

describe('a reply in the message list', () => {
  it('quotes who and what it answers, and jumps to the original when clicked', async () => {
    const onJumpTo = vi.fn()
    item(message({ replyTo: { id: 4, authorName: 'alice', excerpt: 'Anyone up for chess?', deleted: false } }), { onJumpTo })

    const quote = screen.getByRole('button', { name: 'Replying to alice: Anyone up for chess?' })
    expect(quote).toHaveTextContent('aliceAnyone up for chess?')
    await userEvent.click(quote)

    expect(onJumpTo).toHaveBeenCalledWith(4)
  })

  it('says only that the original is gone when it was deleted', () => {
    item(message({ replyTo: { id: 4, deleted: true } }))

    expect(screen.getByRole('button', { name: 'Replying to a deleted message' })).toHaveTextContent('The original message was deleted')
  })

  it('shows no quote on an ordinary message', () => {
    item(message())
    expect(screen.queryByRole('button', { name: /Replying to/ })).not.toBeInTheDocument()
  })

  it('offers a Reply action only when the list can handle one', async () => {
    const onReply = vi.fn()
    const { unmount } = item(message())
    expect(screen.queryByRole('button', { name: 'Reply to message' })).not.toBeInTheDocument()
    unmount()

    item(message(), { onReply })
    await userEvent.click(screen.getByRole('button', { name: 'Reply to message' }))
    expect(onReply).toHaveBeenCalledOnce()
  })
})

describe('the composer while replying', () => {
  it('shows who is being answered and what they said, and can cancel', async () => {
    const onCancelReply = vi.fn()
    render(<Composer onSend={noop} placeholder="Message" replyingTo={message({ content: 'a long thing said earlier' })} onCancelReply={onCancelReply} />)

    expect(screen.getByText('bob')).toBeInTheDocument()
    expect(screen.getByText('a long thing said earlier')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel reply' }))
    expect(onCancelReply).toHaveBeenCalledOnce()
  })

  it('puts the cursor in the box when a reply starts, and Escape cancels it', async () => {
    const onCancelReply = vi.fn()
    render(<Composer onSend={noop} placeholder="Message" replyingTo={message()} onCancelReply={onCancelReply} />)

    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(onCancelReply).toHaveBeenCalledOnce()
  })

  it('shows nothing extra when not replying', () => {
    render(<Composer onSend={noop} placeholder="Message" />)
    expect(screen.queryByRole('button', { name: 'Cancel reply' })).not.toBeInTheDocument()
  })
})

describe('toMessage', () => {
  it('reads the quote, with nulls as missing', () => {
    const m = toMessage({ id: 1, content: 'x', replyTo: { id: 5, authorName: null, excerpt: null, deleted: true } } as never)
    expect(m.replyTo).toEqual({ id: 5, authorName: undefined, excerpt: undefined, deleted: true })
    expect(toMessage({ id: 2, content: 'y', replyTo: null } as never).replyTo).toBeUndefined()
  })
})

describe('replying in a room chat', () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const original = { id: 7, roomId: 1, content: 'Anyone up for chess?', createdAt: '2026-11-03T10:00:00Z', author: { id: 2, username: 'alice' }, reactions: [] }

  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends the id of the answered message with the new one and then clears the reply', async () => {
    const posted: unknown[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const url = new URL(request.url)
        if (url.pathname === '/api/reactions') return json([])
        if (url.pathname === '/api/rooms/1/messages' && request.method === 'POST') {
          posted.push(await request.json())
          return json({ ...original, id: 8, content: 'Count me in', author: { id: 1, username: 'omar' }, replyTo: { id: 7, authorName: 'alice', excerpt: 'Anyone up for chess?', deleted: false } }, 201)
        }
        if (url.pathname === '/api/rooms/1/messages') return json({ content: [original], hasMore: false, nextBefore: null })
        return json({})
      }),
    )
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RoomChat roomId={1} name="Global" />
      </QueryClientProvider>,
    )

    const first = await screen.findByText('Anyone up for chess?')
    await userEvent.click(within(first.closest('li')!).getByRole('button', { name: 'Reply to message' }))
    expect(screen.getByRole('button', { name: 'Cancel reply' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Message' }), 'Count me in{Enter}')

    await waitFor(() => expect(posted).toEqual([{ content: 'Count me in', replyToId: 7 }]))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel reply' })).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: 'Replying to alice: Anyone up for chess?' })).toBeInTheDocument()
  })

  it('sends no reply id for an ordinary message', async () => {
    const posted: unknown[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const url = new URL(request.url)
        if (url.pathname === '/api/reactions') return json([])
        if (url.pathname === '/api/rooms/1/messages' && request.method === 'POST') {
          posted.push(await request.json())
          return json({ ...original, id: 9, content: 'Hello', author: { id: 1, username: 'omar' } }, 201)
        }
        return json({ content: [], hasMore: false, nextBefore: null })
      }),
    )
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RoomChat roomId={1} name="Global" />
      </QueryClientProvider>,
    )

    await userEvent.type(await screen.findByRole('textbox', { name: 'Message' }), 'Hello{Enter}')

    await waitFor(() => expect(posted).toEqual([{ content: 'Hello' }]))
  })
})
