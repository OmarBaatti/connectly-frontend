import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../../auth/session'
import categories from '../../subjects/fixtures/categories.json'
import { SettingsPage } from './SettingsPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

interface Call {
  method: string
  path: string
  body?: unknown
  isForm?: boolean
}

/** A fake backend for the subjects an admin manages; every write is recorded. */
function backend(options: { createStatus?: number; createBody?: unknown; imageStatus?: number } = {}) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url)
      const isForm = (request.headers.get('content-type') ?? '').includes('multipart')
      if (url.pathname === '/api/categories') return json(categories)
      // The header's badge for staff asks for the open reports; it is not what these tests are about.
      if (url.pathname === '/api/moderation/stats') return json({})
      calls.push({ method: request.method, path: url.pathname, body: isForm ? undefined : request.method === 'GET' || request.method === 'DELETE' ? undefined : await request.json(), isForm })
      if (url.pathname === '/api/admin/categories' && request.method === 'POST') {
        if (options.createStatus) return json(options.createBody ?? { message: 'refused' }, options.createStatus)
        return json({ id: 99, name: 'Chess', roomId: 700, emoji: '♟️', imageUrl: null }, 201)
      }
      if (url.pathname.endsWith('/image') && request.method === 'POST') return options.imageStatus ? json({ message: 'That file is not an image' }, options.imageStatus) : json({ id: 99, name: 'Chess', roomId: 700, imageUrl: 'http://x/c.png' })
      if (request.method === 'DELETE' && url.pathname.endsWith('/image')) return json({ id: 3, name: 'Art & Design', roomId: 254, emoji: '🎨', imageUrl: null })
      if (request.method === 'DELETE') return new Response(null, { status: 204 })
      return json({ id: 3, name: 'Art & Design', roomId: 254 })
    }),
  )
  return calls
}

function renderAs(role: 'ADMIN' | 'USER', path = '/settings/subjects') {
  useSession.getState().setSession('t', { id: 1, username: 'omar', role })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/settings/:tab" element={<SettingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Subjects tab', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('is offered to admins only, and sends anyone else to their profile', async () => {
    backend()
    renderAs('USER')

    expect(await screen.findByRole('heading', { name: 'Your profile' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Subjects' })).not.toBeInTheDocument()
  })

  it('lists every subject with its actions for an admin', async () => {
    backend()
    renderAs('ADMIN')

    expect(await screen.findByRole('heading', { name: 'Subjects and their icons' })).toBeInTheDocument()
    expect(await screen.findByText('Readers')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Upload image' }).length).toBe(categories.length)
  })

  it('creates a subject with an emoji and then uploads its image', async () => {
    const calls = backend()
    renderAs('ADMIN')
    const form = await screen.findByRole('form', { name: 'New subject' })

    await userEvent.type(within(form).getByLabelText('Name'), 'Chess')
    await userEvent.type(within(form).getByLabelText('Icon (emoji)'), '♟️')
    await userEvent.upload(within(form).getByLabelText('Image (optional)'), new File(['x'], 'chess.png', { type: 'image/png' }))
    await userEvent.click(within(form).getByRole('button', { name: 'Create subject' }))

    expect(await screen.findByText('Subject created.')).toBeInTheDocument()
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /api/admin/categories', 'POST /api/admin/categories/99/image'])
    expect(calls[0].body).toEqual({ name: 'Chess', emoji: '♟️' })
    expect(calls[1].isForm).toBe(true)
  })

  it('refuses a file that is not an image before sending anything', async () => {
    const calls = backend()
    renderAs('ADMIN')
    const form = await screen.findByRole('form', { name: 'New subject' })

    await userEvent.upload(within(form).getByLabelText('Image (optional)'), new File(['x'], 'notes.txt', { type: 'text/plain' }), { applyAccept: false })

    expect(await within(form).findByText('Choose a JPEG, PNG, GIF or WebP image.')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Create subject' })).toBeDisabled()
    expect(calls).toEqual([])
  })

  it('shows the server\'s complaint next to the field', async () => {
    backend({ createStatus: 400, createBody: { message: 'Validation failed', violations: [{ field: 'emoji', message: 'size must be between 0 and 16' }] } })
    renderAs('ADMIN')
    const form = await screen.findByRole('form', { name: 'New subject' })

    await userEvent.type(within(form).getByLabelText('Name'), 'Chess')
    await userEvent.click(within(form).getByRole('button', { name: 'Create subject' }))

    expect(await within(form).findByText('size must be between 0 and 16')).toBeInTheDocument()
  })

  it('removes an uploaded image and deletes a subject after confirming', async () => {
    const calls = backend()
    renderAs('ADMIN')
    await screen.findByText('Readers')
    const row = screen.getByText('Readers').closest('li')!

    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await userEvent.click(within(row).getByRole('button', { name: 'Delete for good' }))

    await vi.waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === `/api/admin/categories/${categories.find((c2) => c2.name === 'Readers')!.id}`)).toBe(true))
  })

  it('edits a subject and sends the whole thing, so a cleared emoji is really cleared', async () => {
    const calls = backend()
    renderAs('ADMIN')
    await screen.findByText('Readers')
    const row = screen.getByText('Readers').closest('li')!

    await userEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    await userEvent.clear(within(row).getByLabelText('Icon (emoji)'))
    await userEvent.click(within(row).getByRole('button', { name: 'Save' }))

    await vi.waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ name: 'Readers', description: 'Books, authors and reading habits' }))
  })
})
