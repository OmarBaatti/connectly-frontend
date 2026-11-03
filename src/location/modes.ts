import type { components } from '../api/schema'

export type LocationMode = NonNullable<components['schemas']['LocationResponse']['mode']>

export interface ModeInfo {
  id: LocationMode
  title: string
  description: string
  /** Whether choosing it needs a position (the server keeps the real one private). */
  needsPosition: boolean
}

/** The three privacy modes, in the words the app uses everywhere. */
export const MODES: ModeInfo[] = [
  {
    id: 'SHIFTED',
    title: 'Show me on the map',
    description: 'A pin appears near you, moved a random 5 to 10 km from where you really are. Your exact position is never shown to anyone.',
    needsPosition: true,
  },
  {
    id: 'REGION_ONLY',
    title: 'Show only my region',
    description: 'People see your country and region on your messages, but you have no pin on the map.',
    needsPosition: true,
  },
  {
    id: 'ANONYMOUS',
    title: 'Stay anonymous',
    description: 'Nothing about your location is visible. In chats you appear as a visitor.',
    needsPosition: false,
  },
]

export const modeInfo = (mode: LocationMode | undefined): ModeInfo => MODES.find((m) => m.id === mode) ?? MODES[2]
