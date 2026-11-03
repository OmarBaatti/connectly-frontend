import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import exported from '../../account/fixtures/export.json'
import { exportFilename } from '../../account/download'
import { useSession } from '../../auth/session'
import { DataSection } from './DataSection'

/** The export is a real response captured from the backend (account/fixtures/export.json). */
const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

interface Call {
  method: string
  path: string
  body?: unknown
}

function backend(options: { deleteStatus?: number } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      const body = request.method === 'DELETE' ? await request.json().catch(() => undefined) : undefined
      calls.push({ method: request.method, path: url.pathname, body })
      if (url.pathname === '/api/users/me/export') return json(exported)
      if (url.pathname === '/api/users/me' && request.method === 'DELETE') {
        return options.deleteStatus && options.deleteStatus !== 204 ? json({ message: 'The password is incorrect' }, options.deleteStatus) : json(null, 204)
      }
      return json({})
    }),
  )
  return calls
}

function renderSection(role: 'USER' | 'ADMIN' = 'USER') {
  useSession.getState().setSession('t', { id: 1, username: 'omar', role })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/settings/account']}>
        <Routes>
          <Route path="/settings/account" element={<DataSection />} />
          <Route path="/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DataSection', () => {
  let saved: Blob[]

  beforeEach(() => {
    localStorage.clear()
    saved = []
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved.push(blob)
      return 'blob:test'
    })
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('downloads the export as a JSON file named after the day', async () => {
    backend()
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Download my data' }))

    expect(await screen.findByText('Your file was downloaded.')).toBeInTheDocument()
    expect(saved).toHaveLength(1)
    expect(JSON.parse(await saved[0].text())).toEqual(exported)
    expect(exportFilename(new Date('2026-11-03T12:00:00Z'))).toBe('connectly-data-2026-11-03.json')
  })

  it('says so when the export fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ message: 'Too many requests' }, 429)))
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Download my data' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests')
    expect(saved).toHaveLength(0)
  })

  it('asks for the password before deleting, and sends nothing until then', async () => {
    const calls = backend()
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account…' }))
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeDisabled()
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  })

  it('deletes the account with the password, ends the session and goes to the login page', async () => {
    const calls = backend()
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account…' }))
    await userEvent.type(screen.getByLabelText('Your password'), 'Passw0rd123')
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/users/me', body: { password: 'Passw0rd123' } })
    expect(useSession.getState().token).toBeNull()
  })

  it('keeps the account and shows the server message on a wrong password', async () => {
    backend({ deleteStatus: 400 })
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account…' }))
    await userEvent.type(screen.getByLabelText('Your password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The password is incorrect')
    expect(useSession.getState().token).toBe('t')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeEnabled())
  })

  it('lets the user back out without sending anything', async () => {
    const calls = backend()
    renderSection()

    await userEvent.click(screen.getByRole('button', { name: 'Delete my account…' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep my account' }))

    expect(screen.getByRole('button', { name: 'Delete my account…' })).toBeInTheDocument()
    expect(calls).toEqual([])
  })

  it('explains to an admin why they cannot delete their account instead of offering a button that fails', () => {
    backend()
    renderSection('ADMIN')

    expect(screen.queryByRole('button', { name: 'Delete my account…' })).not.toBeInTheDocument()
    expect(screen.getByText(/Admins cannot delete their own account/)).toBeInTheDocument()
  })
})
