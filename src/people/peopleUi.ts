import { create } from 'zustand'

interface PeopleUi {
  /** Whether the people panel on the left is open. */
  open: boolean
  /** The person whose card is showing in the panel, or null for the list. */
  profileId: number | null
  toggle: () => void
  openProfile: (id: number) => void
  showList: () => void
  close: () => void
}

export const usePeopleUi = create<PeopleUi>((set) => ({
  open: false,
  profileId: null,
  toggle: () => set((s) => ({ open: !s.open })),
  openProfile: (profileId) => set({ open: true, profileId }),
  showList: () => set({ profileId: null }),
  close: () => set({ open: false, profileId: null }),
}))
