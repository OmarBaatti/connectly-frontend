import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { NO_SELECTION } from './selection'
import { ZoneBreadcrumb } from './ZoneBreadcrumb'
import { useZoneStore } from './zoneStore'

const italy = { code: 'IT', name: 'Italy', roomId: 10 }
const lazio = { code: 'IT-lazio', name: 'Lazio', roomId: 11 }

describe('ZoneBreadcrumb', () => {
  beforeEach(() => useZoneStore.setState({ selection: NO_SELECTION, hover: null, activeCountry: null }))

  it('invites you to click a country when nothing is selected', () => {
    render(<ZoneBreadcrumb />)

    expect(screen.getByText('Click a country to open its chat')).toBeInTheDocument()
  })

  it('shows the path down to the selected region', () => {
    useZoneStore.setState({ selection: { level: 'region', country: italy, region: lazio } })
    render(<ZoneBreadcrumb />)

    const nav = screen.getByRole('navigation', { name: 'Chat location' })
    expect(nav).toHaveTextContent('Global›Italy›Lazio')
    expect(screen.getByText('Lazio')).toHaveAttribute('aria-current', 'true')
  })

  it('goes back to the country when its step is clicked', async () => {
    useZoneStore.setState({ selection: { level: 'region', country: italy, region: lazio } })
    render(<ZoneBreadcrumb />)

    await userEvent.click(screen.getByRole('button', { name: 'Italy' }))

    expect(useZoneStore.getState().selection).toEqual({ level: 'country', country: italy })
  })

  it('shows a subject after Global, and goes back to the global chat from there', async () => {
    useZoneStore.setState({ selection: { level: 'subject', subject: { id: 9, name: 'Chess', roomId: 90 } } })
    render(<ZoneBreadcrumb />)

    expect(screen.getByRole('navigation', { name: 'Chat location' })).toHaveTextContent('Global›Chess')
    await userEvent.click(screen.getByRole('button', { name: 'Global' }))

    expect(useZoneStore.getState().selection).toEqual({ level: 'global' })
  })

  it('opens the global chat from the first step', async () => {
    useZoneStore.setState({ selection: { level: 'country', country: italy } })
    render(<ZoneBreadcrumb />)

    await userEvent.click(screen.getByRole('button', { name: 'Global' }))

    expect(useZoneStore.getState().selection).toEqual({ level: 'global' })
  })
})
