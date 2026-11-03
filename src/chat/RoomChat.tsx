import { useState } from 'react'
import { useSession } from '../auth/session'
import { Composer } from './Composer'
import { MessageList } from './MessageList'
import type { ChatMessage } from './types'
import { useAllowedReactions, useRoomChat } from './useRoomChat'

function Skeleton() {
  return (
    <div aria-label="Loading messages" role="status" className="flex flex-1 flex-col gap-4 p-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex animate-pulse gap-3">
          <div className="size-8 rounded-full bg-hover" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-hover" />
            <div className="h-3 w-5/6 rounded bg-hover" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** The messages of one room and the box to write in it. Remounted (key) for each room, so nothing carries over. */
export function RoomChat({ roomId, name }: { roomId: number; name: string }) {
  const user = useSession((s) => s.user)
  const { chat, loadOlder, post, edit, deleteMessage, react, report } = useRoomChat(roomId)
  const reactions = useAllowedReactions().data ?? []
  const [replying, setReplying] = useState<ChatMessage | null>(null)

  if (chat.isPending) return <Skeleton />
  if (!chat.data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
        <p role="alert" className="text-danger">
          The messages could not be loaded.
        </p>
        <button type="button" onClick={() => void chat.refetch()} className="rounded-xl border border-edge px-4 py-2 transition hover:bg-hover">
          Try again
        </button>
      </div>
    )
  }

  const { messages, hasMoreOlder } = chat.data
  return (
    <>
      <MessageList
        messages={messages}
        viewerId={user?.id}
        canModerate={user?.role === 'MODERATOR' || user?.role === 'ADMIN'}
        reactions={reactions}
        hasMoreOlder={hasMoreOlder}
        loadingOlder={loadOlder.isPending}
        onLoadOlder={() => loadOlder.mutate()}
        onEdit={(message, content) => edit.mutateAsync({ messageId: message.id, content })}
        onDelete={(message) => deleteMessage.mutateAsync(message.id)}
        onReact={(message, emoji) => react.mutateAsync({ message, emoji })}
        onReport={(message, reason) => report.mutateAsync({ messageId: message.id, reason })}
        onReply={setReplying}
        emptyText={`No messages yet. Be the first to write in ${name}.`}
      />
      <Composer
        onSend={async (content) => {
          await post.mutateAsync({ content, replyToId: replying?.id })
          setReplying(null)
        }}
        placeholder={`Message ${name}`}
        replyingTo={replying}
        onCancelReply={() => setReplying(null)}
      />
    </>
  )
}
