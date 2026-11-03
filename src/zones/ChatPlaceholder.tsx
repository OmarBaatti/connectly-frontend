import { roomOf } from './selection'
import { useZoneData } from './useZoneData'
import { useZoneStore } from './zoneStore'

function title(selection: ReturnType<typeof useZoneStore.getState>['selection']): string {
  switch (selection.level) {
    case 'global':
      return 'Global chat'
    case 'country':
      return `${selection.country.name} chat`
    case 'region':
      return `${selection.region.name} chat`
    default:
      return ''
  }
}

/** Stands in for the chat drawer until the next phase: it shows which chat room the selection opens. */
export function ChatPlaceholder() {
  const selection = useZoneStore((s) => s.selection)
  const globalRoomId = useZoneData().data?.globalRoomId
  const room = roomOf(selection, globalRoomId)
  if (room === undefined) return null

  return (
    <aside aria-label="Chat" className="glass-strong pointer-events-auto absolute top-20 right-4 z-10 w-72 rounded-2xl p-4">
      <h2 className="text-sm font-semibold">{title(selection)}</h2>
      <p className="mt-1 text-xs text-ink-soft">Room {room}. The messages appear here in the next phase.</p>
    </aside>
  )
}
