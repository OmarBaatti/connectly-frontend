import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { OnboardingDialog } from './OnboardingDialog'
import { usePickStore } from './pickStore'

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

function renderDialog(me: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn(async () => json(me)))
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <OnboardingDialog />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('OnboardingDialog', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 7, username: 'omar', firstName: 'Omar' })
    usePickStore.getState().cancel()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('welcomes a user who never set a location and explains the choice', async () => {
    renderDialog({ mode: 'ANONYMOUS' })

    expect(await screen.findByRole('dialog', { name: /Welcome, Omar/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Show me on the map/ })).toBeInTheDocument()
  })

  it('stays away from someone who already chose', async () => {
    renderDialog({ mode: 'SHIFTED', positionUpdatedAt: '2026-11-01T10:00:00Z' })

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with "Not now" and does not come back', async () => {
    renderDialog({ mode: 'ANONYMOUS' })

    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem('connectly.onboarded.7')).toBe('1')
  })

  it('closes with Escape', async () => {
    renderDialog({ mode: 'ANONYMOUS' })
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is not shown again once it was seen', async () => {
    localStorage.setItem('connectly.onboarded.7', '1')
    renderDialog({ mode: 'ANONYMOUS' })

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
