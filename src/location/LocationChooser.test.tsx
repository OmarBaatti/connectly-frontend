import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { LocationChooser } from './LocationChooser'
import { usePickStore } from './pickStore'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

interface Calls {
  puts: unknown[]
}

/** A fake backend with the user's location; PUT answers with what was asked for. */
function backend(me: Record<string, unknown>, options: { putStatus?: number; putBody?: unknown } = {}) {
  const calls: Calls = { puts: [] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === '/api/users/me/location' && request.method === 'GET') return json(me)
      if (url.pathname === '/api/users/me/location' && request.method === 'PUT') {
        const body = await request.json()
        calls.puts.push(body)
        if (options.putStatus) return json(options.putBody ?? { message: 'refused' }, options.putStatus)
        return json({ ...me, ...(body as object) })
      }
      return json({ message: 'not found' }, 404)
    }),
  )
  return calls
}

function renderChooser(onDone = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/settings/location']}>
        <Routes>
          <Route path="/settings/location" element={<LocationChooser onDone={onDone} />} />
          <Route path="/" element={<p>map page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return onDone
}

describe('LocationChooser', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
    usePickStore.getState().cancel()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('offers the three modes in plain words', async () => {
    backend({ mode: 'ANONYMOUS' })
    renderChooser()

    expect(await screen.findByRole('radio', { name: /Show me on the map/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Show only my region/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Stay anonymous/ })).toBeChecked()
  })

  it('saves anonymous without any position', async () => {
    const calls = backend({ mode: 'SHIFTED', positionUpdatedAt: '2026-11-01T10:00:00Z' })
    const onDone = renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Stay anonymous/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await vi.waitFor(() => calls.puts[0])).toEqual({ mode: 'ANONYMOUS' })
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  })

  it('needs a position for the map mode when there is none yet', async () => {
    backend({ mode: 'ANONYMOUS' })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show me on the map/ }))

    expect(screen.getByRole('button', { name: 'Use my current location' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pick a place on the map' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('sends the browser position with the chosen mode', async () => {
    const calls = backend({ mode: 'ANONYMOUS' })
    vi.stubGlobal('navigator', {
      geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 41.9, longitude: 12.5 } }) },
    })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show me on the map/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Use my current location' }))

    expect(await vi.waitFor(() => calls.puts[0])).toEqual({ mode: 'SHIFTED', latitude: 41.9, longitude: 12.5 })
  })

  it('explains a blocked browser position and points to the map instead', async () => {
    backend({ mode: 'ANONYMOUS' })
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) => fail({ code: 1, PERMISSION_DENIED: 1 }),
      },
    })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show me on the map/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Use my current location' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('blocked location access')
  })

  it('starts picking a place on the map and goes there', async () => {
    backend({ mode: 'ANONYMOUS' })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show only my region/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Pick a place on the map' }))

    expect(usePickStore.getState().mode).toBe('REGION_ONLY')
    expect(await screen.findByText('map page')).toBeInTheDocument()
  })

  it('lets someone who has a place switch mode without giving it again', async () => {
    const calls = backend({ mode: 'SHIFTED', positionUpdatedAt: '2026-11-01T10:00:00Z', countryName: 'Italy' })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show only my region/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Switch, keep my place' }))

    expect(await vi.waitFor(() => calls.puts[0])).toEqual({ mode: 'REGION_ONLY' })
  })

  it('says when the position cannot be moved yet, and disables moving it', async () => {
    backend({ mode: 'SHIFTED', positionUpdatedAt: '2026-11-01T10:00:00Z', positionChangeAllowedAfter: '2099-01-01T00:00:00Z' })
    renderChooser()

    expect(await screen.findByText(/You can move your position again after/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update from my location' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Pick a place on the map' })).toBeDisabled()
  })

  it('shows what the server refused, with times in the reader\'s time', async () => {
    backend(
      { mode: 'ANONYMOUS' },
      { putStatus: 429, putBody: { message: 'You can change your position again after 2026-11-03T12:00:00Z' } },
    )
    vi.stubGlobal('navigator', {
      geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 1, longitude: 2 } }) },
    })
    renderChooser()

    await userEvent.click(await screen.findByRole('radio', { name: /Show me on the map/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Use my current location' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('You can change your position again after')
    expect(alert).not.toHaveTextContent('T12:00:00Z')
  })
})
