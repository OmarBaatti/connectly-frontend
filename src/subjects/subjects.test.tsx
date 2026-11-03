import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSession } from '../auth/session'
import { NO_SELECTION } from '../zones/selection'
import { useZoneStore } from '../zones/zoneStore'
import categories from './fixtures/categories.json'
import { SubjectIcon } from './SubjectIcon'
import { SubjectsMenu } from './SubjectsMenu'
import { toSubject } from './types'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function serve(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn(async () => json(body, status)))
}

function renderMenu() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SubjectsMenu />
    </QueryClientProvider>,
  )
}

describe('toSubject', () => {
  it('turns the nulls the server sends into undefined', () => {
    const subject = toSubject({ id: 1, name: 'IT', description: null, emoji: '💻', imageUrl: null, roomId: 5 } as never)

    expect(subject).toEqual({ id: 1, name: 'IT', description: undefined, emoji: '💻', imageUrl: undefined, roomId: 5 })
  })

  it('leaves out a subject that has no chat room, since it could not be opened', () => {
    expect(toSubject({ id: 1, name: 'IT', roomId: null } as never)).toBeNull()
    expect(toSubject({ name: 'IT', roomId: 5 })).toBeNull()
  })
})

describe('SubjectIcon', () => {
  it('prefers the uploaded image', () => {
    const { container } = render(<SubjectIcon subject={{ name: 'Chess', emoji: '♟️', imageUrl: 'http://x/chess.png' }} />)

    expect(container.querySelector('img')).toHaveAttribute('src', 'http://x/chess.png')
    expect(container).not.toHaveTextContent('♟️')
  })

  it('falls back to the emoji, then to the first letter', () => {
    const { container, rerender } = render(<SubjectIcon subject={{ name: 'Chess', emoji: '♟️' }} />)
    expect(container).toHaveTextContent('♟️')

    rerender(<SubjectIcon subject={{ name: 'Chess' }} />)
    expect(container).toHaveTextContent('C')
  })

  it('shows the emoji when the picture cannot be loaded', () => {
    const { container } = render(<SubjectIcon subject={{ name: 'Chess', emoji: '♟️', imageUrl: 'http://x/broken.png' }} />)

    fireEvent.error(container.querySelector('img')!)

    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('♟️')
  })
})

describe('SubjectsMenu', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().setSession('t', { id: 1, username: 'omar' })
    useZoneStore.setState({ selection: NO_SELECTION, hover: null, activeCountry: null })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is a closed circle until clicked', async () => {
    serve(categories)
    renderMenu()

    expect(screen.getByRole('button', { name: 'Subjects' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('list', { name: 'Subjects' })).not.toBeInTheDocument()
  })

  it('opens a column with every subject, each with its icon and name, from the real server response', async () => {
    serve(categories)
    renderMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))

    const list = await screen.findByRole('list', { name: 'Subjects' })
    expect(within(list).getAllByRole('button')).toHaveLength(categories.length)
    expect(within(list).getByRole('button', { name: /Readers/ })).toHaveTextContent('📚')
    expect(screen.getByRole('button', { name: 'Subjects' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('opens the subject chat and closes the menu when one is chosen', async () => {
    serve(categories)
    renderMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))

    await userEvent.click(await screen.findByRole('button', { name: /^IT/ }))

    const selection = useZoneStore.getState().selection
    expect(selection.level).toBe('subject')
    expect(selection.level === 'subject' && selection.subject.name).toBe('IT')
    expect(screen.queryByRole('list', { name: 'Subjects' })).not.toBeInTheDocument()
  })

  it('marks the chosen subject and shows its icon on the round button', async () => {
    serve(categories)
    renderMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))
    await userEvent.click(await screen.findByRole('button', { name: /^Music/ }))

    expect(screen.getByRole('button', { name: 'Subjects' })).toHaveTextContent('🎵')
    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))
    expect(await screen.findByRole('button', { name: /^Music/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('closes with Escape or a click elsewhere', async () => {
    serve(categories)
    renderMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))
    await screen.findByRole('list', { name: 'Subjects' })

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('list', { name: 'Subjects' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))
    await screen.findByRole('list', { name: 'Subjects' })
    await userEvent.click(document.body)
    expect(screen.queryByRole('list', { name: 'Subjects' })).not.toBeInTheDocument()
  })

  it('says so when there are no subjects', async () => {
    serve([])
    renderMenu()

    await userEvent.click(screen.getByRole('button', { name: 'Subjects' }))

    expect(await screen.findByText('No subjects yet')).toBeInTheDocument()
  })

  it('tries again when the subjects could not be loaded', async () => {
    const answers = [json({ message: 'boom' }, 500), json(categories)]
    const fake = vi.fn(async () => answers.shift() ?? json(categories))
    vi.stubGlobal('fetch', fake)
    renderMenu()
    const button = screen.getByRole('button', { name: 'Subjects' })
    await vi.waitFor(() => expect(button).toHaveAttribute('title', expect.stringContaining('could not be loaded')))

    await userEvent.click(button)
    await vi.waitFor(() => expect(fake).toHaveBeenCalledTimes(2))
    await userEvent.click(button)

    expect(await screen.findByRole('list', { name: 'Subjects' })).toBeInTheDocument()
  })
})
