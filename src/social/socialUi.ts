import { create } from 'zustand'
import { usePeopleUi } from '../people/peopleUi'
import type { Contact } from './types'

export type SocialTab = 'messages' | 'friends' | 'requests'

interface SocialUi {
  /** Whether the messages and friends panel on the left is open. */
  open: boolean
  tab: SocialTab
  /** The conversation showing in the panel, or null for the lists. */
  conversation: { id: number; with: Contact } | null
  toggle: () => void
  openTab: (tab: SocialTab) => void
  openConversation: (conversation: { id: number; with: Contact }) => void
  showLists: () => void
  close: () => void
}

/** The panel shares its place on the left with the people list, so opening one closes the other. */
export const useSocialUi = create<SocialUi>((set) => ({
  open: false,
  tab: 'messages',
  conversation: null,
  toggle: () => set((s) => (s.open ? { open: false, conversation: null } : { open: true })),
  openTab: (tab) => set({ open: true, tab, conversation: null }),
  openConversation: (conversation) => set({ open: true, tab: 'messages', conversation }),
  showLists: () => set({ conversation: null }),
  close: () => set({ open: false, conversation: null }),
}))

useSocialUi.subscribe((state, previous) => {
  if (state.open && !previous.open) usePeopleUi.getState().close()
})
usePeopleUi.subscribe((state, previous) => {
  if (state.open && !previous.open) useSocialUi.getState().close()
})
