import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { LoginPage } from './LoginPage'

function renderLogin() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>map page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('logs in and moves to the map', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({ token: 't', expiresInSeconds: 3600, user: { id: 1, username: 'omar' } }, 200),
      ),
    )
    renderLogin()

    await userEvent.type(screen.getByLabelText('Email'), 'omar@test.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('map page')).toBeInTheDocument()
    expect(useSession.getState().token).toBe('t')
  })

  it('shows the server message when the credentials are wrong', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 401, message: 'Invalid email or password' }, 401)))
    renderLogin()

    await userEvent.type(screen.getByLabelText('Email'), 'omar@test.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(useSession.getState().token).toBeNull()
  })

  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    renderLogin()

    await userEvent.type(screen.getByLabelText('Email'), 'omar@test.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server'))
  })
})
