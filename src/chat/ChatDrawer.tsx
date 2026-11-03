import { NO_SELECTION, roomOf, type Selection } from '../zones/selection'
import { useZoneData } from '../zones/useZoneData'
import { useZoneStore } from '../zones/zoneStore'
import { SubjectIcon } from '../subjects/SubjectIcon'
import { RoomChat } from './RoomChat'

function describe(selection: Selection): { title: string; subtitle: string } {
  switch (selection.level) {
    case 'global':
      return { title: 'Global chat', subtitle: 'Everyone on Connectly' }
    case 'subject':
      return { title: selection.subject.name, subtitle: 'Subject chat' }
    case 'country':
      return { title: selection.country.name, subtitle: 'Country chat' }
    case 'region':
      return { title: selection.region.name, subtitle: `Region chat · ${selection.country.name}` }
    default:
      return { title: '', subtitle: '' }
  }
}

/** The chat of whatever is selected on the map, in a panel on the right. One chat at a time. */
export function ChatDrawer() {
  const selection = useZoneStore((s) => s.selection)
  const select = useZoneStore((s) => s.select)
  const globalRoomId = useZoneData().data?.globalRoomId
  const room = roomOf(selection, globalRoomId)
  if (room === undefined) return null
  const { title, subtitle } = describe(selection)

  return (
    <aside
      aria-label={`${title} chat`}
      className="glass-strong pointer-events-auto absolute top-[5.25rem] right-[5rem] bottom-12 z-10 flex w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl"
    >
      <header className="flex items-center gap-3 border-b border-edge px-4 py-3">
        {selection.level === 'subject' && <SubjectIcon subject={selection.subject} size={36} />}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{title}</h2>
          <p className="text-xs text-ink-soft">{subtitle}</p>
        </div>
        <button
          type="button"
          aria-label="Close chat"
          onClick={() => select(NO_SELECTION)}
          className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-white/10 hover:text-ink"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <RoomChat key={room} roomId={room} name={title} />
    </aside>
  )
}
