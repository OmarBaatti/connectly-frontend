import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Avatar } from '../components/Avatar'
import { formatFull, formatTime } from './format'
import { MAX_MESSAGE_LENGTH, MAX_REPORT_LENGTH, type ChatMessage } from './types'
import { useAction } from './useAction'

type Mode = 'view' | 'edit' | 'delete' | 'report' | 'react'

interface Props {
  message: ChatMessage
  mine: boolean
  canDelete: boolean
  /** The emojis the server accepts as reactions. */
  reactions: string[]
  onEdit: (content: string) => Promise<unknown>
  onDelete: () => Promise<unknown>
  onReact: (emoji: string) => Promise<unknown>
  onReport: (reason: string) => Promise<unknown>
  /** Starts a reply to this message. */
  onReply?: () => void
  /** Scrolls to a message this one answers, if it is on screen. */
  onJumpTo?: (messageId: number) => void
}

const BADGE_STYLE: Record<string, string> = {
  LOCAL: 'bg-brand/25 text-brand',
  DEMONYM: 'bg-brand/15 text-brand',
  CONNATIONAL: 'bg-hover text-ink-soft',
  FOREIGNER: 'bg-hover text-ink-soft',
  ANONYMOUS: 'bg-hover text-ink-soft',
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  )
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-md text-ink-soft transition hover:bg-hover hover:text-ink"
    >
      <Icon>{children}</Icon>
    </button>
  )
}

const smallButton = 'rounded-lg px-3 py-1 text-xs font-medium transition disabled:opacity-60'
const textBox = 'w-full resize-none rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm focus:border-brand focus:outline-none'

/** One message with its author, time, reactions and the actions the viewer may take on it. */
export function MessageItem({ message, mine, canDelete, reactions, onEdit, onDelete, onReact, onReport, onReply, onJumpTo }: Props) {
  const [mode, setMode] = useState<Mode>('view')
  const [draft, setDraft] = useState(message.content)
  const [reason, setReason] = useState('')
  const [reported, setReported] = useState(false)
  const action = useAction()

  const open = (next: Mode) => {
    action.clear()
    setMode(next)
  }
  const close = () => open('view')

  async function save() {
    const content = draft.trim()
    if (!content || content === message.content) return close()
    if (await action.run(() => onEdit(content))) close()
  }

  function editKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') close()
    else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void save()
    }
  }

  async function sendReport() {
    if (await action.run(() => onReport(reason.trim()))) {
      setReported(true)
      setReason('')
      close()
    }
  }

  return (
    <li data-message-id={message.id} className="group relative flex gap-2.5 px-4 py-1.5 transition-colors focus-within:bg-hover/60 hover:bg-hover/60">
      <Avatar user={message.author} size={32} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium">{message.author.username}</span>
          {message.author.badge && (
            <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${BADGE_STYLE[message.author.badge.type] ?? BADGE_STYLE.ANONYMOUS}`}>
              {message.author.badge.label}
            </span>
          )}
          <time dateTime={message.createdAt} title={formatFull(message.createdAt)} className="text-xs text-ink-soft">
            {formatTime(message.createdAt)}
          </time>
          {message.editedAt && (
            <span title={`Edited ${formatFull(message.editedAt)}`} className="text-xs text-ink-soft">
              (edited)
            </span>
          )}
        </div>

        {message.replyTo && (
          <button
            type="button"
            aria-label={message.replyTo.deleted ? 'Replying to a deleted message' : `Replying to ${message.replyTo.authorName}: ${message.replyTo.excerpt}`}
            onClick={() => onJumpTo?.(message.replyTo!.id)}
            className="mt-0.5 mb-1 flex w-full min-w-0 items-baseline gap-1.5 rounded-lg border-l-2 border-brand/70 bg-hover/70 py-0.5 pr-2 pl-2 text-left text-xs text-ink-soft transition hover:bg-hover"
          >
            {message.replyTo.deleted ? (
              <span className="italic">The original message was deleted</span>
            ) : (
              <>
                <strong className="shrink-0 font-medium text-ink">{message.replyTo.authorName}</strong>
                <span className="truncate">{message.replyTo.excerpt}</span>
              </>
            )}
          </button>
        )}

        {mode === 'edit' ? (
          <div className="mt-1 flex flex-col gap-2">
            <textarea
              autoFocus
              aria-label="Edit message"
              value={draft}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={editKeys}
              // A text box that opens with autofocus puts the cursor at the start; editing begins at the end.
              onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
              rows={2}
              className={textBox}
            />
            <div className="flex gap-2">
              <button type="button" disabled={action.pending} onClick={save} className={`${smallButton} bg-brand text-brand-ink`}>
                Save
              </button>
              <button type="button" onClick={close} className={`${smallButton} border border-edge`}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm break-words whitespace-pre-wrap">{message.content}</p>
        )}

        {message.reactions.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1" aria-label="Reactions">
            {message.reactions.map((reaction) => (
              <li key={reaction.emoji}>
                <button
                  type="button"
                  aria-pressed={reaction.reactedByMe}
                  aria-label={`${reaction.emoji} ${reaction.count}${reaction.reactedByMe ? ', you reacted' : ''}`}
                  onClick={() => void action.run(() => onReact(reaction.emoji))}
                  className={`rounded-full border px-2 py-0.5 text-xs transition ${
                    reaction.reactedByMe ? 'border-brand bg-brand/20' : 'border-edge hover:bg-hover'
                  }`}
                >
                  {reaction.emoji} {reaction.count}
                </button>
              </li>
            ))}
          </ul>
        )}

        {mode === 'react' && (
          <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Choose a reaction">
            {reactions.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={async () => {
                  if (await action.run(() => onReact(emoji))) close()
                }}
                className="grid size-8 place-items-center rounded-lg text-lg transition hover:bg-hover"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {mode === 'delete' && (
          <div className="mt-1 flex items-center gap-2 text-sm">
            <span>Delete this message?</span>
            <button type="button" disabled={action.pending} onClick={() => void action.run(onDelete)} className={`${smallButton} border border-danger/60 text-danger`}>
              Delete
            </button>
            <button type="button" onClick={close} className={`${smallButton} border border-edge`}>
              Keep
            </button>
          </div>
        )}

        {mode === 'report' && (
          <div className="mt-1 flex flex-col gap-2">
            <textarea
              autoFocus
              aria-label="Why are you reporting this message?"
              placeholder="Why are you reporting this message?"
              value={reason}
              maxLength={MAX_REPORT_LENGTH}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              className={textBox}
            />
            <div className="flex gap-2">
              <button type="button" disabled={action.pending || !reason.trim()} onClick={sendReport} className={`${smallButton} bg-brand text-brand-ink`}>
                Send report
              </button>
              <button type="button" onClick={close} className={`${smallButton} border border-edge`}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {reported && mode === 'view' && (
          <p role="status" className="mt-1 text-xs text-brand">
            Reported. A moderator will take a look.
          </p>
        )}
        {action.error && (
          <p role="alert" className="mt-1 text-xs text-danger">
            {action.error}
          </p>
        )}
      </div>

      {mode === 'view' && (
        <div className="absolute top-0.5 right-3 flex rounded-lg border border-line bg-surface opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
          {onReply && (
            <ToolButton label="Reply to message" onClick={onReply}>
              <path d="M9 7L4 12l5 5M4 12h10a6 6 0 016 6" />
            </ToolButton>
          )}
          <ToolButton label="Add a reaction" onClick={() => open('react')}>
            <circle cx="12" cy="12" r="9" />
            <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01" />
          </ToolButton>
          {mine && (
            <ToolButton
              label="Edit message"
              onClick={() => {
                setDraft(message.content)
                open('edit')
              }}
            >
              <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
            </ToolButton>
          )}
          {canDelete && (
            <ToolButton label="Delete message" onClick={() => open('delete')}>
              <path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" />
            </ToolButton>
          )}
          {!mine && (
            <ToolButton label="Report message" onClick={() => open('report')}>
              <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
            </ToolButton>
          )}
        </div>
      )}
    </li>
  )
}
