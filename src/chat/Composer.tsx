import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { MAX_MESSAGE_LENGTH, type ChatMessage } from './types'
import { useAction } from './useAction'

/** Show the counter once the message gets this close to the limit. */
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 300

/** The box at the bottom of a chat. Enter sends, Shift+Enter starts a new line. */
export function Composer({
  onSend,
  placeholder,
  replyingTo,
  onCancelReply,
}: {
  onSend: (content: string) => Promise<unknown>
  placeholder: string
  /** The message being answered, shown above the box until sent or cancelled. */
  replyingTo?: ChatMessage | null
  onCancelReply?: () => void
}) {
  const [text, setText] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const replyId = replyingTo?.id
  // Starting a reply puts the cursor in the box, ready to type.
  useEffect(() => {
    if (replyId !== undefined) box.current?.focus()
  }, [replyId])
  const action = useAction()
  const content = text.trim()

  async function send() {
    if (!content || action.pending) return
    if (await action.run(() => onSend(content))) setText('')
  }

  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape' && replyingTo) {
      onCancelReply?.()
      return
    }
    // Enter also confirms a word while typing with an input method (Japanese, Chinese...), which must not send.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void send()
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void send()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5 border-t border-line p-3">
      {replyingTo && (
        <div className="flex items-center gap-2 rounded-xl border-l-2 border-brand bg-hover px-3 py-1.5 text-xs">
          <div className="min-w-0 flex-1">
            <p className="text-ink-soft">
              Replying to <strong className="font-medium text-ink">{replyingTo.author.username}</strong>
            </p>
            <p className="truncate">{replyingTo.content}</p>
          </div>
          <button type="button" aria-label="Cancel reply" onClick={onCancelReply} className="grid size-6 place-items-center rounded-full text-ink-soft transition hover:bg-hover hover:text-ink">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
          aria-label="Message"
          placeholder={placeholder}
          value={text}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={keys}
          className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm [field-sizing:content] focus:border-brand focus:outline-none"
        />
        <button
          type="submit"
          disabled={!content || action.pending}
          className="h-10 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink transition hover:brightness-110 disabled:opacity-50"
        >
          Send
        </button>
      </div>
      {text.length >= COUNTER_FROM && (
        <p className="text-right text-xs text-ink-soft" aria-live="polite">
          {text.length.toLocaleString('en')} / {MAX_MESSAGE_LENGTH.toLocaleString('en')}
        </p>
      )}
      {action.error && (
        <p role="alert" className="text-xs text-danger">
          {action.error}
        </p>
      )}
    </form>
  )
}
