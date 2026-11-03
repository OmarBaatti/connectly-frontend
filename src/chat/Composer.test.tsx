import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiFailure } from '../api/errors'
import { Composer } from './Composer'
import { MAX_MESSAGE_LENGTH } from './types'

const setup = (onSend = vi.fn(async () => undefined)) => {
  render(<Composer onSend={onSend} placeholder="Message Italy" />)
  return { onSend, box: screen.getByRole('textbox', { name: 'Message' }) }
}

describe('Composer', () => {
  it('sends on Enter, trimmed, and clears the box', async () => {
    const { onSend, box } = setup()

    await userEvent.type(box, '  ciao 🇮🇹  {Enter}')

    expect(onSend).toHaveBeenCalledWith('ciao 🇮🇹')
    expect(box).toHaveValue('')
  })

  it('starts a new line on Shift+Enter instead of sending', async () => {
    const { onSend, box } = setup()

    await userEvent.type(box, 'one{Shift>}{Enter}{/Shift}two')

    expect(onSend).not.toHaveBeenCalled()
    expect(box).toHaveValue('one\ntwo')
  })

  it('cannot send an empty or blank message', async () => {
    const { onSend, box } = setup()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()

    await userEvent.type(box, '   {Enter}')

    expect(onSend).not.toHaveBeenCalled()
  })

  it('keeps the text and shows the reason when sending fails, with the time in the reader\'s time', async () => {
    const onSend = vi.fn(async () => {
      throw new ApiFailure({ message: 'You are muted until 2026-11-03T12:00:00Z' }, 403)
    })
    const { box } = setup(onSend)

    await userEvent.type(box, 'hello{Enter}')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('You are muted until')
    expect(alert).not.toHaveTextContent('T12:00:00Z')
    expect(box).toHaveValue('hello')
  })

  it('shows a counter only when the message nears the limit', async () => {
    const { box } = setup()
    await userEvent.type(box, 'short')
    expect(screen.queryByText(/ \/ /)).not.toBeInTheDocument()

    await userEvent.click(box)
    await userEvent.paste('x'.repeat(MAX_MESSAGE_LENGTH - 250))

    expect(screen.getByText(/\/ 2,000/)).toBeInTheDocument()
  })
})
