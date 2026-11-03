import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../../auth/session'
import { SettingsPage } from './SettingsPage'

const user = { id: 1, username: 'omar', firstName: 'Omar', lastName: 'B', email: 'omar@test.dev', role: 'USER' as const }

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/settings/:tab" element={<SettingsPage />} />
          <Route path="/" element={<p>map page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('token', user)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('opens the profile tab for an unknown section', () => {
    renderAt('/settings/nonsense')

    expect(screen.getByRole('heading', { name: 'Your profile' })).toBeInTheDocument()
  })

  it('saves profile changes and updates the logged-in user', async () => {
    const fetchMock = vi.fn(async (request: Request) => {
      expect(request.method).toBe('PATCH')
      return json({ ...user, firstName: 'Omarino' })
    })
    vi.stubGlobal('fetch', fetchMock)
    renderAt('/settings/profile')

    const first = screen.getByLabelText('First name')
    await userEvent.clear(first)
    await userEvent.type(first, 'Omarino')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Saved.')
    expect(useSession.getState().user?.firstName).toBe('Omarino')
  })

  it('shows the server message next to the field that was refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ message: 'Validation failed', violations: [{ field: 'username', message: 'is already taken' }] }, 400)),
    )
    renderAt('/settings/profile')

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('is already taken')).toBeInTheDocument()
  })

  it('refuses a file that is not an image before uploading it', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderAt('/settings/profile')

    const input = screen.getByLabelText('Choose a profile photo')
    await userEvent.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }), { applyAccept: false })

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a JPEG, PNG, GIF or WebP image.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not send a password change when the two new passwords differ', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderAt('/settings/security')

    await userEvent.type(screen.getByLabelText('Current password'), 'Oldpass123')
    await userEvent.type(screen.getByLabelText('New password'), 'Newpass123')
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'Different123')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))

    expect(screen.getByText('The two passwords are different.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('signs back in after a password change, because the change ends every session', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const path = new URL(request.url).pathname
        calls.push(`${request.method} ${path}`)
        if (path === '/api/users/me/password') return new Response(null, { status: 204 })
        return json({ token: 'fresh-token', expiresInSeconds: 900, user })
      }),
    )
    renderAt('/settings/security')

    await userEvent.type(screen.getByLabelText('Current password'), 'Oldpass123')
    await userEvent.type(screen.getByLabelText('New password'), 'Newpass123')
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'Newpass123')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))

    await waitFor(() => expect(useSession.getState().token).toBe('fresh-token'))
    expect(calls).toEqual(['PUT /api/users/me/password', 'POST /api/auth/login'])
    expect(await screen.findByRole('status')).toHaveTextContent('Password changed')
  })

  it('logs out: ends the session on the server and returns to the login flow', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    renderAt('/settings/account')

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    await waitFor(() => expect(useSession.getState().token).toBeNull())
    expect(new URL((fetchMock.mock.calls[0] as unknown as [Request])[0].url).pathname).toBe('/api/auth/logout')
  })
})
