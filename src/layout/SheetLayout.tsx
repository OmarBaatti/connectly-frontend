import { useEffect } from 'react'
import { usePeopleUi } from '../people/peopleUi'
import { useSocialUi } from '../social/socialUi'
import { useZoneStore } from '../zones/zoneStore'
import { useNarrow } from './useNarrow'

/**
 * On a phone only one sheet fits at a time. The chat sheet steps aside while another panel is open (the selection
 * stays, so closing the panel brings the chat back), and picking a place on the map closes the people list and the
 * inbox so the chat it opens is not hidden behind them. Draws nothing.
 */
export function SheetLayout() {
  const narrow = useNarrow()
  useEffect(() => {
    if (!narrow) return
    return useZoneStore.subscribe((state, previous) => {
      if (state.selection !== previous.selection && state.selection.level !== 'none') {
        usePeopleUi.getState().close()
        useSocialUi.getState().close()
      }
    })
  }, [narrow])
  return null
}
