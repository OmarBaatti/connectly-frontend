import { create } from 'zustand'

export type Theme = 'dark' | 'light'

const KEY = 'connectly.theme'

function load(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* the choice then lasts until the tab closes */
  }
}

interface ThemeState {
  theme: Theme
  toggle: () => void
}

export const useTheme = create<ThemeState>((set, get) => ({
  theme: load(),
  toggle: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
    apply(next)
    set({ theme: next })
  },
}))

/** Called once before the first render so the page never flashes the wrong theme. */
export function initTheme() {
  document.documentElement.dataset.theme = useTheme.getState().theme
}
