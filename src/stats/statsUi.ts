import { create } from 'zustand'
import { usePeopleUi } from '../people/peopleUi'
import { useSocialUi } from '../social/socialUi'

export type StatsTab = 'here' | 'community' | 'me'

interface StatsUi {
  /** Whether the statistics panel on the left is open. */
  open: boolean
  tab: StatsTab
  toggle: () => void
  setTab: (tab: StatsTab) => void
  close: () => void
}

/** Shares its place on the left with the people list and the inbox: opening any one closes the others. */
export const useStatsUi = create<StatsUi>((set) => ({
  open: false,
  tab: 'here',
  toggle: () => set((s) => ({ open: !s.open })),
  setTab: (tab) => set({ tab }),
  close: () => set({ open: false }),
}))

useStatsUi.subscribe((state, previous) => {
  if (!state.open || previous.open) return
  usePeopleUi.getState().close()
  useSocialUi.getState().close()
})
usePeopleUi.subscribe((state, previous) => {
  if (state.open && !previous.open) useStatsUi.getState().close()
})
useSocialUi.subscribe((state, previous) => {
  if (state.open && !previous.open) useStatsUi.getState().close()
})
