import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import adminStats from './fixtures/admin-stats.json'
import bans from './fixtures/bans.json'
import modStats from './fixtures/mod-stats.json'
import mutes from './fixtures/mutes.json'
import reportsDismissed from './fixtures/reports-dismissed.json'
import reportsOpen from './fixtures/reports-open.json'
import users from './fixtures/users.json'
import usersSanctioned from './fixtures/users-sanctioned.json'
import { StaffPage } from './StaffPage'

/** Replays responses captured from the real backend (see fixtures/), exactly as they came. */
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
const noContent = () => new Response(null, { status: 204 })

interface Call {
  method: string
  path: string
  query: string
  body: unknown
}

function backend(options: { users?: unknown } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      const text = request.method === 'GET' || request.method === 'DELETE' ? '' : await request.clone().text()
      calls.push({ method: request.method, path: url.pathname, query: url.search, body: text ? JSON.parse(text) : undefined })
      const { pathname } = url
      if (pathname === '/api/moderation/reports' && request.method === 'GET') return json(url.searchParams.get('status') === 'DISMISSED' ? reportsDismissed : reportsOpen)
      if (pathname.startsWith('/api/moderation/reports/')) return json(reportsOpen.content[0])
      if (pathname === '/api/moderation/users') return json(options.users ?? users)
      if (pathname.endsWith('/mutes') && request.method === 'GET') return json(mutes)
      if (pathname.endsWith('/mutes')) return request.method === 'DELETE' ? noContent() : json(mutes.content[0])
      if (pathname === '/api/moderation/bans') return json(bans)
      if (pathname.endsWith('/ban')) return request.method === 'DELETE' ? noContent() : json(bans.content[0])
      if (pathname === '/api/moderation/stats') return json(modStats)
      if (pathname === '/api/admin/stats') return json(adminStats)
      if (pathname.endsWith('/role')) return json({})
      return json({})
    }),
  )
  return calls
}

function renderAt(path: string, role: 'USER' | 'MODERATOR' | 'ADMIN') {
  useSession.getState().setSession('t', { id: 1, username: 'me', role })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<p>the map</p>} />
          <Route path="/moderation/:tab" element={<StaffPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the moderation console with real backend responses', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('sends everyone who is not staff back to the map', async () => {
    backend()
    renderAt('/moderation/reports', 'USER')
    expect(await screen.findByText('the map')).toBeInTheDocument()
  })

  it('lists open reports with the message, the reason and the reporter', async () => {
    backend()
    renderAt('/moderation/reports', 'MODERATOR')

    const list = await screen.findByRole('list', { name: 'Reports' })
    const first = within(list).getAllByRole('listitem')[0]
    expect(within(list).getAllByRole('listitem')).toHaveLength(reportsOpen.content.length)
    expect(first).toHaveTextContent(reportsOpen.content[0].reason)
    expect(first).toHaveTextContent(reportsOpen.content[0].message.content)
    expect(first).toHaveTextContent(reportsOpen.content[0].reporter.username)
  })

  it('resolves a report, deleting the message when asked', async () => {
    const calls = backend()
    renderAt('/moderation/reports', 'MODERATOR')
    const first = within(await screen.findByRole('list', { name: 'Reports' })).getAllByRole('listitem')[0]

    await userEvent.click(within(first).getByRole('checkbox', { name: 'Also delete the message' }))
    await userEvent.click(within(first).getByRole('button', { name: 'Resolve' }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'POST', path: `/api/moderation/reports/${reportsOpen.content[0].id}/resolve`, body: { deleteMessage: true } })))
  })

  it('dismisses a report', async () => {
    const calls = backend()
    renderAt('/moderation/reports', 'MODERATOR')
    const first = within(await screen.findByRole('list', { name: 'Reports' })).getAllByRole('listitem')[0]

    await userEvent.click(within(first).getByRole('button', { name: 'Dismiss' }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'POST', path: `/api/moderation/reports/${reportsOpen.content[0].id}/dismiss` })))
  })

  it('mutes the author of a report for the chosen time', async () => {
    const calls = backend()
    renderAt('/moderation/reports', 'MODERATOR')
    const first = within(await screen.findByRole('list', { name: 'Reports' })).getAllByRole('listitem')[0]
    const sender = reportsOpen.content[0].message.sender

    await userEvent.click(within(first).getByRole('button', { name: `Mute ${sender.username}` }))
    const form = within(first).getByRole('form', { name: `Mute ${sender.username}` })
    await userEvent.selectOptions(within(form).getByRole('combobox'), '1 day')
    await userEvent.type(within(form).getByLabelText(/Reason/), 'Insults')
    await userEvent.click(within(form).getByRole('button', { name: 'Mute' }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'POST', path: `/api/moderation/users/${sender.id}/mutes`, body: { durationMinutes: 1440, reason: 'Insults' } })))
  })

  it('shows handled reports under Dismissed, with who handled them', async () => {
    const calls = backend()
    renderAt('/moderation/reports', 'MODERATOR')
    await screen.findByRole('list', { name: 'Reports' })

    await userEvent.click(screen.getByRole('button', { name: 'Dismissed' }))

    await waitFor(() => expect(calls.some((c) => c.query.includes('status=DISMISSED'))).toBe(true))
    const handled = await screen.findAllByText(new RegExp(`Dismissed by ${reportsDismissed.content[0].handledBy.username}`))
    expect(handled).toHaveLength(reportsDismissed.content.length)
  })

  it('finds people and offers to lift a mute on someone who is muted', async () => {
    const calls = backend({ users: usersSanctioned })
    renderAt('/moderation/users', 'MODERATOR')

    const person = usersSanctioned.content[0]
    const row = within(await screen.findByRole('list', { name: 'People' })).getAllByRole('listitem')[0]
    expect(row).toHaveTextContent(/muted until/)
    await userEvent.click(within(row).getByRole('button', { name: `Lift the mute of ${person.username}` }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'DELETE', path: `/api/moderation/users/${person.id}/mutes` })))
  })

  it('bans a person with a reason', async () => {
    const calls = backend()
    renderAt('/moderation/users', 'MODERATOR')
    const person = users.content[0]
    const row = within(await screen.findByRole('list', { name: 'People' })).getAllByRole('listitem')[0]

    await userEvent.click(within(row).getByRole('button', { name: `Ban ${person.username}` }))
    const form = within(row).getByRole('form', { name: `Ban ${person.username}` })
    await userEvent.type(within(form).getByLabelText(/Reason/), 'Spam')
    await userEvent.click(within(form).getByRole('button', { name: 'Ban' }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'POST', path: `/api/moderation/users/${person.id}/ban`, body: { reason: 'Spam' } })))
  })

  it('lets only admins change a role', async () => {
    const calls = backend()
    renderAt('/moderation/users', 'ADMIN')
    const person = users.content[0]
    const row = within(await screen.findByRole('list', { name: 'People' })).getAllByRole('listitem')[0]

    await userEvent.selectOptions(within(row).getByLabelText(`Role of ${person.username}`), 'moderator')
    await userEvent.click(within(row).getByRole('button', { name: 'Change role' }))

    await waitFor(() => expect(calls).toContainEqual(expect.objectContaining({ method: 'PATCH', path: `/api/admin/users/${person.id}/role`, body: { role: 'MODERATOR' } })))
  })

  it('shows no role control to a moderator', async () => {
    backend()
    renderAt('/moderation/users', 'MODERATOR')
    await screen.findByRole('list', { name: 'People' })
    expect(screen.queryByLabelText(/^Role of /)).not.toBeInTheDocument()
  })

  it('lists mutes and bans and lifts them', async () => {
    const calls = backend()
    renderAt('/moderation/sanctions', 'MODERATOR')

    const muteList = await screen.findByRole('list', { name: 'Mute list' })
    await userEvent.click(within(muteList).getByRole('button', { name: `Lift the mute of ${mutes.content[0].user.username}` }))
    const banList = await screen.findByRole('list', { name: 'Ban list' })
    await userEvent.click(within(banList).getByRole('button', { name: `Unban ${bans.content[0].user.username}` }))

    await waitFor(() => {
      expect(calls).toContainEqual(expect.objectContaining({ method: 'DELETE', path: `/api/moderation/users/${mutes.content[0].user.id}/mutes` }))
      expect(calls).toContainEqual(expect.objectContaining({ method: 'DELETE', path: `/api/moderation/users/${bans.content[0].user.id}/ban` }))
    })
  })

  it('shows the moderation numbers to a moderator and the platform numbers only to an admin', async () => {
    backend()
    renderAt('/moderation/overview', 'MODERATOR')
    expect(await screen.findByRole('region', { name: 'Moderation' })).toBeInTheDocument()
    expect(screen.getByText('Open reports').closest('div')).toHaveTextContent(String(modStats.openReports))
    expect(screen.queryByRole('region', { name: 'Platform' })).not.toBeInTheDocument()
  })

  it('adds the platform numbers for an admin', async () => {
    const calls = backend()
    renderAt('/moderation/overview', 'ADMIN')
    expect(await screen.findByRole('region', { name: 'Platform' })).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/api/admin/stats')).toBe(true)
    expect(screen.getByRole('img', { name: /New people per day/ })).toBeInTheDocument()
  })

  it('does not ask moderators for admin-only data', async () => {
    const calls = backend()
    renderAt('/moderation/overview', 'MODERATOR')
    await screen.findByRole('region', { name: 'Moderation' })
    expect(calls.some((c) => c.path === '/api/admin/stats')).toBe(false)
  })
})
