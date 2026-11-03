import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { MAX_MESSAGE_LENGTH } from './types'
import { useAction } from './useAction'

/** Show the counter once the message gets this close to the limit. */
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 300

/** The box at the bottom of a chat. Enter sends, Shift+Enter starts a new line. */
export function Composer({ onSend, placeholder }: { onSend: (content: string) => Promise<unknown>; placeholder: string }) {
  const [text, setText] = useState('')
  const action = useAction()
  const content = text.trim()

  async function send() {
    if (!content || action.pending) return
    if (await action.run(() => onSend(content))) setText('')
  }

  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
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
    <form onSubmit={submit} className="flex flex-col gap-1.5 border-t border-edge p-3">
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Message"
          placeholder={placeholder}
          value={text}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={keys}
          className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-edge bg-black/15 px-3 py-2 text-sm [field-sizing:content] focus:border-brand focus:outline-none"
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
