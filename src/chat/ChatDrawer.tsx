import { useNarrow } from '../layout/useNarrow'
import { usePeopleUi } from '../people/peopleUi'
import { useSocialUi } from '../social/socialUi'
import { useStatsUi } from '../stats/statsUi'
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
  // On a phone the chat gives way while the people list, inbox or statistics are open.
  const narrow = useNarrow()
  const peopleOpen = usePeopleUi((s) => s.open)
  const inboxOpen = useSocialUi((s) => s.open)
  const statsOpen = useStatsUi((s) => s.open)
  const sideOpen = peopleOpen || inboxOpen || statsOpen
  if (room === undefined || (narrow && sideOpen)) return null
  const { title, subtitle } = describe(selection)

  return (
    <aside
      aria-label={`${title} chat`}
      className="relative flex h-full w-[26rem] shrink-0 flex-col overflow-hidden border-l border-line bg-surface max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:h-[60dvh] max-md:w-auto max-md:rounded-t-3xl max-md:border-t max-md:border-l-0 max-md:shadow-glass"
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
          className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-hover hover:text-ink"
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
