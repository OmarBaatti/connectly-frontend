import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { dayKey, dayLabel } from './format'
import { MessageItem } from './MessageItem'
import type { ChatMessage } from './types'

interface Props {
  messages: ChatMessage[]
  viewerId: number | undefined
  /** Moderators and admins may delete anyone's message. */
  canModerate: boolean
  reactions: string[]
  hasMoreOlder: boolean
  loadingOlder: boolean
  onLoadOlder: () => void
  onEdit: (message: ChatMessage, content: string) => Promise<unknown>
  onDelete: (message: ChatMessage) => Promise<unknown>
  onReact: (message: ChatMessage, emoji: string) => Promise<unknown>
  onReport: (message: ChatMessage, reason: string) => Promise<unknown>
  onReply?: (message: ChatMessage) => void
  emptyText: string
}

/** How close to the bottom still counts as "reading the latest messages". */
const NEAR_BOTTOM = 80

/**
 * The messages, oldest at the top. New ones keep the view at the bottom if you were there; if you scrolled up to
 * read, nothing moves and a button offers to jump down. Loading older messages keeps what you were reading in place.
 */
export function MessageList(props: Props) {
  const { messages, viewerId, canModerate, reactions, hasMoreOlder, loadingOlder, onLoadOlder, onEdit, onDelete, onReact, onReport, onReply, emptyText } = props
  const scroller = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  const last = useRef<{ first?: number; last?: number; height: number }>({ height: 0 })
  const [unseen, setUnseen] = useState(false)

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const first = messages[0]?.id
    const newest = messages[messages.length - 1]
    const before = last.current
    const prepended = before.first !== undefined && first !== undefined && first < before.first && newest?.id === before.last
    const appended = before.last !== undefined && newest !== undefined && newest.id > before.last

    if (prepended) el.scrollTop += el.scrollHeight - before.height
    else if (before.last === undefined || atBottom.current || (appended && newest?.author.id === viewerId)) el.scrollTop = el.scrollHeight
    else if (appended) queueMicrotask(() => setUnseen(true))

    last.current = { first, last: newest?.id, height: el.scrollHeight }
  }, [messages, viewerId])

  /** Brings a quoted message into view and flashes it, if it is among the loaded ones. */
  function jumpTo(messageId: number) {
    const target = scroller.current?.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`)
    if (!target) return
    target.scrollIntoView({ block: 'center', behavior: 'smooth' })
    target.classList.add('bg-brand/20')
    setTimeout(() => target.classList.remove('bg-brand/20'), 1400)
  }

  function onScroll() {
    const el = scroller.current
    if (!el) return
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM
    if (atBottom.current) setUnseen(false)
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto py-2">
        {hasMoreOlder && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={onLoadOlder}
              className="rounded-full border border-edge px-3 py-1 text-xs text-ink-soft transition hover:bg-hover hover:text-ink disabled:opacity-60"
            >
              {loadingOlder ? 'Loading…' : 'Load earlier messages'}
            </button>
          </div>
        )}
        {messages.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-soft">{emptyText}</p>
        ) : (
          <ol aria-label="Messages">
            {messages.map((message, index) => {
              const newDay = index === 0 || dayKey(messages[index - 1].createdAt) !== dayKey(message.createdAt)
              return (
                <Fragment key={message.id}>
                  {newDay && (
                    <li aria-hidden className="flex items-center gap-3 px-4 py-2 text-xs text-ink-soft">
                      <span className="h-px flex-1 bg-edge" />
                      {dayLabel(message.createdAt)}
                      <span className="h-px flex-1 bg-edge" />
                    </li>
                  )}
                  <MessageItem
                    message={message}
                    mine={message.author.id === viewerId}
                    canDelete={message.author.id === viewerId || canModerate}
                    reactions={reactions}
                    onEdit={(content) => onEdit(message, content)}
                    onDelete={() => onDelete(message)}
                    onReact={(emoji) => onReact(message, emoji)}
                    onReport={(reason) => onReport(message, reason)}
                    onReply={onReply ? () => onReply(message) : undefined}
                    onJumpTo={jumpTo}
                  />
                </Fragment>
              )
            })}
          </ol>
        )}
      </div>
      {unseen && (
        <button
          type="button"
          onClick={() => {
            const el = scroller.current
            if (el) el.scrollTop = el.scrollHeight
          }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-ink shadow-glass"
        >
          New messages ↓
        </button>
      )}
    </div>
  )
}
