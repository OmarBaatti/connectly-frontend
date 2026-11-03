import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../../auth/session'
import { PrivacySection } from './PrivacySection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function backend(initial = { listed: true, showOnline: true, allowStrangerMessages: true }, putStatus = 200) {
  const puts: unknown[] = []
  let state = initial
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method === 'PUT') {
        const change = await request.json()
        puts.push(change)
        if (putStatus !== 200) return json({ message: 'Too many requests' }, putStatus)
        state = { ...state, ...change }
      }
      return json(state)
    }),
  )
  return puts
}

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <PrivacySection />
    </QueryClientProvider>,
  )
}

describe('PrivacySection', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('shows the current settings', async () => {
    backend({ listed: false, showOnline: true, allowStrangerMessages: false })
    renderSection()

    const listed = await screen.findByRole('switch', { name: /Show me in the people list/ })
    await vi.waitFor(() => expect(listed).not.toBeChecked())
    expect(screen.getByRole('switch', { name: /Show when I am online/ })).toBeChecked()
    expect(screen.getByRole('switch', { name: /Allow messages from strangers/ })).not.toBeChecked()
  })

  it('lets you stop strangers from messaging you first', async () => {
    const puts = backend()
    renderSection()

    const strangers = await screen.findByRole('switch', { name: /Allow messages from strangers/ })
    await vi.waitFor(() => expect(strangers).toBeChecked())
    await userEvent.click(strangers)

    await vi.waitFor(() => expect(puts).toEqual([{ allowStrangerMessages: false }]))
  })

  it('changes one setting at a time', async () => {
    const puts = backend()
    renderSection()

    await userEvent.click(await screen.findByRole('switch', { name: /Show me in the people list/ }))
    await vi.waitFor(() => expect(puts).toEqual([{ listed: false }]))
    await userEvent.click(screen.getByRole('switch', { name: /Show when I am online/ }))

    await vi.waitFor(() => expect(puts).toEqual([{ listed: false }, { showOnline: false }]))
    expect(screen.getByRole('switch', { name: /Show me in the people list/ })).not.toBeChecked()
  })

  it('shows what the server refused', async () => {
    backend({ listed: true, showOnline: true, allowStrangerMessages: true }, 429)
    renderSection()

    await userEvent.click(await screen.findByRole('switch', { name: /Show me in the people list/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests')
  })
})
