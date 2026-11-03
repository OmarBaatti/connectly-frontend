import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProjectionToggle } from './ProjectionToggle'
import { useProjection } from './projection'

describe('the globe switch', () => {
  beforeEach(() => {
    localStorage.clear()
    useProjection.setState({ projection: 'mercator' })
  })

  it('starts on the flat map and offers the globe', () => {
    render(<ProjectionToggle />)
    expect(screen.getByRole('button', { name: 'Switch to the globe' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('switches both ways and remembers the choice on this device', async () => {
    render(<ProjectionToggle />)

    await userEvent.click(screen.getByRole('button', { name: 'Switch to the globe' }))
    expect(useProjection.getState().projection).toBe('globe')
    expect(localStorage.getItem('connectly.projection')).toBe('globe')

    await userEvent.click(screen.getByRole('button', { name: 'Switch to the flat map' }))
    expect(useProjection.getState().projection).toBe('mercator')
    expect(localStorage.getItem('connectly.projection')).toBe('mercator')
  })
})
