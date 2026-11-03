import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MessageItem } from './MessageItem'
import type { ChatMessage } from './types'

const message: ChatMessage = {
  id: 7,
  content: 'Buongiorno <b>tutti</b>',
  createdAt: '2026-11-03T10:30:00Z',
  author: { id: 2, username: 'giulia', badge: { type: 'LOCAL', label: 'Local' } },
  reactions: [{ emoji: '👍', count: 2, reactedByMe: true }],
}

function setup(props: { mine?: boolean; canDelete?: boolean; message?: ChatMessage } = {}) {
  const handlers = {
    onEdit: vi.fn(async () => undefined),
    onDelete: vi.fn(async () => undefined),
    onReact: vi.fn(async () => undefined),
    onReport: vi.fn(async () => undefined),
  }
  render(
    <ol>
      <MessageItem message={props.message ?? message} mine={props.mine ?? false} canDelete={props.canDelete ?? false} reactions={['👍', '❤️']} {...handlers} />
    </ol>,
  )
  return handlers
}

describe('MessageItem', () => {
  it('shows who wrote it, their badge, and the text as plain text', () => {
    setup()

    expect(screen.getByText('giulia')).toBeInTheDocument()
    expect(screen.getByText('Local')).toBeInTheDocument()
    // The markup in the message is shown as typed, never interpreted.
    expect(screen.getByText('Buongiorno <b>tutti</b>')).toBeInTheDocument()
  })

  it('offers edit and delete on your own message, but not report', () => {
    setup({ mine: true, canDelete: true })

    expect(screen.getByRole('button', { name: 'Edit message' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete message' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Report message' })).not.toBeInTheDocument()
  })

  it('offers report on someone else\'s message, and delete only to moderators', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Report message' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit message' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete message' })).not.toBeInTheDocument()
  })

  it('lets a moderator delete a message that is not theirs', () => {
    setup({ canDelete: true })

    expect(screen.getByRole('button', { name: 'Delete message' })).toBeInTheDocument()
  })

  it('saves an edit with the new text', async () => {
    const handlers = setup({ mine: true })

    await userEvent.click(screen.getByRole('button', { name: 'Edit message' }))
    const box = screen.getByRole('textbox', { name: 'Edit message' })
    await userEvent.clear(box)
    await userEvent.type(box, 'corrected{Enter}')

    expect(handlers.onEdit).toHaveBeenCalledWith('corrected')
  })

  it('starts editing with the cursor at the end of the text', async () => {
    const handlers = setup({ mine: true })

    await userEvent.click(screen.getByRole('button', { name: 'Edit message' }))
    await userEvent.keyboard('!{Enter}')

    expect(handlers.onEdit).toHaveBeenCalledWith('Buongiorno <b>tutti</b>!')
  })

  it('asks before deleting', async () => {
    const handlers = setup({ mine: true, canDelete: true })

    await userEvent.click(screen.getByRole('button', { name: 'Delete message' }))
    expect(handlers.onDelete).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(handlers.onDelete).toHaveBeenCalledOnce()
  })

  it('toggles a reaction from its chip, and shows whether you gave it', async () => {
    const handlers = setup()
    const chip = screen.getByRole('button', { name: '👍 2, you reacted' })
    expect(chip).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(chip)

    expect(handlers.onReact).toHaveBeenCalledWith('👍')
  })

  it('adds a reaction from the picker', async () => {
    const handlers = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Add a reaction' }))
    await userEvent.click(screen.getByRole('button', { name: '❤️' }))

    expect(handlers.onReact).toHaveBeenCalledWith('❤️')
  })

  it('needs a reason before a report can be sent', async () => {
    const handlers = setup()

    await userEvent.click(screen.getByRole('button', { name: 'Report message' }))
    expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: /reporting/ }), 'spam')
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }))

    expect(handlers.onReport).toHaveBeenCalledWith('spam')
    expect(await screen.findByRole('status')).toHaveTextContent('Reported')
  })

  it('marks an edited message', () => {
    setup({ message: { ...message, editedAt: '2026-11-03T10:40:00Z' } })

    expect(screen.getByText('(edited)')).toBeInTheDocument()
  })
})
