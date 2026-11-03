import { useEffect, useRef, useState } from 'react'
import { useSession } from '../auth/session'
import { Composer } from '../chat/Composer'
import { MessageList } from '../chat/MessageList'
import type { ChatMessage } from '../chat/types'
import { useAllowedReactions } from '../chat/useRoomChat'
import { PersonAvatar } from '../people/PersonAvatar'
import { usePeopleUi } from '../people/peopleUi'
import { useSocialUi } from './socialUi'
import type { Contact } from './types'
import { useConversationChat } from './useConversationChat'

/** One private conversation inside the left panel. Opening it, and every new message while it is open, marks it read. */
export function ConversationView({ id, contact }: { id: number; contact: Contact }) {
  const user = useSession((s) => s.user)
  const showLists = useSocialUi((s) => s.showLists)
  const openProfile = usePeopleUi((s) => s.openProfile)
  const { chat, loadOlder, post, edit, deleteMessage, react, report, markRead } = useConversationChat(id)
  const reactions = useAllowedReactions().data ?? []
  const [replying, setReplying] = useState<ChatMessage | null>(null)

  // Marked once for each new message from the other person: on opening, and again whenever one arrives while open.
  const newestFromThem = chat.data?.messages.findLast((m) => m.author.id !== user?.id)?.id
  const marked = useRef<number | undefined>(undefined)
  const { mutate: sendRead } = markRead
  useEffect(() => {
    if (newestFromThem === undefined || marked.current === newestFromThem) return
    marked.current = newestFromThem
    sendRead()
  }, [newestFromThem, sendRead])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b border-edge px-3 py-2.5">
        <button type="button" onClick={showLists} className="rounded-lg px-2 py-1 text-sm text-ink-soft transition hover:bg-hover hover:text-ink">
          ← Messages
        </button>
        <button
          type="button"
          aria-label={`Open ${contact.username}'s profile`}
          onClick={() => openProfile(contact.id)}
          className="ml-auto flex min-w-0 items-center gap-2 rounded-xl px-2 py-1 transition hover:bg-hover"
        >
          <PersonAvatar username={contact.username} profileImageUrl={contact.profileImageUrl} online={false} size={28} />
          <span className="truncate text-sm font-semibold">{contact.username}</span>
        </button>
      </header>

      {chat.isPending && (
        <p role="status" className="p-6 text-center text-sm text-ink-soft">
          Loading…
        </p>
      )}
      {chat.isError && !chat.data && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
          <p role="alert" className="text-danger">
            The messages could not be loaded.
          </p>
          <button type="button" onClick={() => void chat.refetch()} className="rounded-xl border border-edge px-4 py-2 transition hover:bg-hover">
            Try again
          </button>
        </div>
      )}
      {chat.data && (
        <>
          <MessageList
            messages={chat.data.messages}
            viewerId={user?.id}
            canModerate={false}
            reactions={reactions}
            hasMoreOlder={chat.data.hasMoreOlder}
            loadingOlder={loadOlder.isPending}
            onLoadOlder={() => loadOlder.mutate()}
            onEdit={(message, content) => edit.mutateAsync({ messageId: message.id, content })}
            onDelete={(message) => deleteMessage.mutateAsync(message.id)}
            onReact={(message, emoji) => react.mutateAsync({ message, emoji })}
            onReport={(message, reason) => report.mutateAsync({ messageId: message.id, reason })}
            onReply={setReplying}
            emptyText={`No messages yet. Say hello to ${contact.username}.`}
          />
          <Composer
            onSend={async (content) => {
              await post.mutateAsync({ content, replyToId: replying?.id })
              setReplying(null)
            }}
            placeholder={`Message ${contact.username}`}
            replyingTo={replying}
            onCancelReply={() => setReplying(null)}
          />
        </>
      )}
    </div>
  )
}
