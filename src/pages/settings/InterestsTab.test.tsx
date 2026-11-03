import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toggled } from '../../interests/useInterests'
import { InterestsTab } from './InterestsTab'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const subjects = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `Subject ${i + 1}`, roomId: 100 + i, emoji: '⭐' }))

function backend(initial: number[], options: { putStatus?: number } = {}) {
  let chosen = initial
  const puts: number[][] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === '/api/categories') return json(subjects)
      if (url.pathname === '/api/users/me/interests' && request.method === 'GET') return json(chosen.map((id) => ({ id, name: `Subject ${id}` })))
      if (url.pathname === '/api/users/me/interests' && request.method === 'PUT') {
        const body = (await request.json()) as { categoryIds: number[] }
        puts.push(body.categoryIds)
        if (options.putStatus) return json({ message: 'Choose at most 10 interests' }, options.putStatus)
        chosen = body.categoryIds
        return json(chosen.map((id) => ({ id, name: `Subject ${id}` })))
      }
      return json({})
    }),
  )
  return puts
}

function renderTab() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <InterestsTab />
    </QueryClientProvider>,
  )
}

describe('InterestsTab', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows every subject with the chosen ones pressed and counts them', async () => {
    backend([2, 5])
    renderTab()

    expect(await screen.findByRole('button', { name: /Subject 2/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Subject 1$/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('2 of 10 chosen')).toBeInTheDocument()
  })

  it('saves as you click: adding sends the whole new list, removing sends it without that subject', async () => {
    const puts = backend([2])
    renderTab()

    await userEvent.click(await screen.findByRole('button', { name: /Subject 7/ }))
    await waitFor(() => expect(puts).toContainEqual([2, 7]))
    expect(await screen.findByText('2 of 10 chosen')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Subject 2$/ }))
    await waitFor(() => expect(puts).toContainEqual([7]))
  })

  it('stops offering more once ten are chosen, but still lets one be removed', async () => {
    const puts = backend([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    renderTab()

    expect(await screen.findByRole('button', { name: /Subject 11/ })).toBeDisabled()
    expect(screen.getByText(/That is the most/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Subject 3$/ }))

    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).not.toContain(3)
  })

  it('puts the list back and says why when the server refuses', async () => {
    backend([2], { putStatus: 400 })
    renderTab()

    await userEvent.click(await screen.findByRole('button', { name: /Subject 7/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose at most 10 interests')
    await waitFor(() => expect(screen.getByRole('button', { name: /Subject 7/ })).toHaveAttribute('aria-pressed', 'false'))
  })
})

describe('toggled', () => {
  it('adds a missing id at the end and removes a present one', () => {
    expect(toggled([1, 2], 3)).toEqual([1, 2, 3])
    expect(toggled([1, 2, 3], 2)).toEqual([1, 3])
    expect(toggled([], 5)).toEqual([5])
  })
})
