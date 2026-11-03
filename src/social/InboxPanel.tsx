import { useState } from 'react'
import { describeError } from '../api/errors'
import { localizeTimes, whenShort } from '../chat/format'
import { PersonAvatar } from '../people/PersonAvatar'
import { usePeopleUi } from '../people/peopleUi'
import { ConversationView } from './ConversationView'
import { useSocialUi, type SocialTab } from './socialUi'
import { badgeText, type Contact, type Conversation, type Friend, type FriendRequest } from './types'
import { useAcceptRequest, useDropRequest, useFriendRequests, useFriends, useInbox, useNotifications, useStartConversation, useUnfriend } from './useSocial'

function Badge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span aria-label={`${count} waiting`} className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold text-brand-ink">
      {badgeText(count)}
    </span>
  )
}

function Empty({ children }: { children: string }) {
  return <p className="p-6 text-center text-sm text-ink-soft">{children}</p>
}

function Loading() {
  return (
    <p role="status" className="p-6 text-center text-sm text-ink-soft">
      Loading…
    </p>
  )
}

function Failed({ error }: { error: unknown }) {
  return (
    <p role="alert" className="p-6 text-center text-sm text-danger">
      {describeError(error)}
    </p>
  )
}

function ConversationRow({ conversation, onOpen }: { conversation: Conversation; onOpen: () => void }) {
  const { with: contact, lastMessage, unreadCount } = conversation
  const unread = unreadCount > 0
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={unread ? `${contact.username}, ${unreadCount} unread` : contact.username}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-hover focus-visible:bg-hover"
      >
        <PersonAvatar username={contact.username} profileImageUrl={contact.profileImageUrl} online={false} />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm ${unread ? 'font-semibold' : 'font-medium'}`}>{contact.username}</span>
          <span className={`block truncate text-xs ${unread ? 'text-ink' : 'text-ink-soft'}`}>
            {lastMessage ? `${lastMessage.fromMe ? 'You: ' : ''}${lastMessage.content}` : 'No messages yet'}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-ink-soft">
          <span>{whenShort(lastMessage?.createdAt ?? conversation.lastActivityAt)}</span>
          {unread && <Badge count={unreadCount} />}
        </span>
      </button>
    </li>
  )
}

function Messages() {
  const inbox = useInbox()
  const open = useSocialUi((s) => s.openConversation)
  if (inbox.isPending) return <Loading />
  if (inbox.isError) return <Failed error={inbox.error} />
  if (inbox.data.length === 0) return <Empty>No conversations yet. Open someone's card in People and press Message.</Empty>
  return (
    <ul aria-label="Conversations">
      {inbox.data.map((conversation) => (
        <ConversationRow key={conversation.id} conversation={conversation} onOpen={() => open({ id: conversation.id, with: conversation.with })} />
      ))}
    </ul>
  )
}

function ContactName({ contact }: { contact: Contact }) {
  const openProfile = usePeopleUi((s) => s.openProfile)
  return (
    <button type="button" onClick={() => openProfile(contact.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open ${contact.username}'s profile`}>
      <PersonAvatar username={contact.username} profileImageUrl={contact.profileImageUrl} online={false} />
      <span className="truncate text-sm font-medium">{contact.username}</span>
    </button>
  )
}

const smallButton = 'rounded-full border border-edge px-3 py-1 text-xs transition hover:bg-hover disabled:opacity-60'

function FriendRow({ friend }: { friend: Friend }) {
  const start = useStartConversation()
  const unfriend = useUnfriend()
  const [sure, setSure] = useState(false)
  return (
    <li className="rounded-xl px-3 py-2 hover:bg-hover/60">
      <div className="flex items-center gap-2">
        <ContactName contact={friend.user} />
        <button type="button" className={smallButton} disabled={start.isPending} onClick={() => start.mutate(friend.user.id)}>
          Message
        </button>
        {sure ? (
          <button type="button" className={`${smallButton} border-danger/60 text-danger`} disabled={unfriend.isPending} onClick={() => unfriend.mutate(friend.user.id)}>
            Confirm
          </button>
        ) : (
          <button type="button" className={`${smallButton} text-ink-soft`} aria-label={`Remove ${friend.user.username} from friends`} onClick={() => setSure(true)}>
            Remove
          </button>
        )}
      </div>
      {(start.isError || unfriend.isError) && (
        <p role="alert" className="pt-1 text-xs text-danger">
          {describeError(start.error ?? unfriend.error)}
        </p>
      )}
    </li>
  )
}

function Friends() {
  const friends = useFriends()
  if (friends.isPending) return <Loading />
  if (friends.isError) return <Failed error={friends.error} />
  if (friends.data.length === 0) return <Empty>No friends yet. Send a request from someone's card in People.</Empty>
  return (
    <ul aria-label="Friends">
      {friends.data.map((friend) => (
        <FriendRow key={friend.user.id} friend={friend} />
      ))}
    </ul>
  )
}

function RequestRow({ request }: { request: FriendRequest }) {
  const accept = useAcceptRequest()
  const drop = useDropRequest()
  const incoming = request.direction === 'INCOMING'
  const error = accept.error ?? drop.error
  return (
    <li className="rounded-xl px-3 py-2 hover:bg-hover/60">
      <div className="flex items-center gap-2">
        <ContactName contact={request.user} />
        {incoming && (
          <button type="button" className={`${smallButton} bg-brand font-semibold text-brand-ink`} disabled={accept.isPending || drop.isPending} onClick={() => accept.mutate(request.id)}>
            Accept
          </button>
        )}
        <button type="button" className={`${smallButton} text-ink-soft`} disabled={accept.isPending || drop.isPending} onClick={() => drop.mutate(request.id)}>
          {incoming ? 'Decline' : 'Cancel'}
        </button>
      </div>
      {error != null && (
        <p role="alert" className="pt-1 text-xs text-danger">
          {describeError(error)}
        </p>
      )}
    </li>
  )
}

function Requests() {
  const incoming = useFriendRequests('INCOMING')
  const outgoing = useFriendRequests('OUTGOING')
  if (incoming.isPending || outgoing.isPending) return <Loading />
  if (incoming.isError) return <Failed error={incoming.error} />
  if (outgoing.isError) return <Failed error={outgoing.error} />
  if (incoming.data.length === 0 && outgoing.data.length === 0) return <Empty>No friend requests.</Empty>
  return (
    <>
      {incoming.data.length > 0 && (
        <section aria-label="Received requests">
          <h3 className="px-3 pt-1 pb-1 text-xs font-medium tracking-wide text-ink-soft uppercase">Received</h3>
          <ul>
            {incoming.data.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </section>
      )}
      {outgoing.data.length > 0 && (
        <section aria-label="Sent requests">
          <h3 className="px-3 pt-3 pb-1 text-xs font-medium tracking-wide text-ink-soft uppercase">Sent</h3>
          <ul>
            {outgoing.data.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** The panel behind the bell: private conversations, friends and friend requests, and one conversation when open. */
export function InboxPanel() {
  const { open, tab, conversation, openTab, close } = useSocialUi()
  const summary = useNotifications().data

  if (!open) return null

  const tabs: { id: SocialTab; label: string; count: number }[] = [
    { id: 'messages', label: 'Messages', count: summary?.unreadMessages ?? 0 },
    { id: 'friends', label: 'Friends', count: 0 },
    { id: 'requests', label: 'Requests', count: summary?.incomingFriendRequests ?? 0 },
  ]

  return (
    <aside
      aria-label="Messages and friends"
      className="relative flex h-full w-[24rem] shrink-0 flex-col overflow-hidden border-r border-line bg-surface max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:h-[60dvh] max-md:w-auto max-md:rounded-t-3xl max-md:border-t max-md:border-r-0 max-md:shadow-glass"
    >
      {conversation ? (
        <ConversationView key={conversation.id} id={conversation.id} contact={conversation.with} />
      ) : (
        <>
          <header className="flex flex-col gap-2 border-b border-edge p-3">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 px-1 font-semibold">Inbox</h2>
              <button
                type="button"
                aria-label="Close inbox"
                onClick={close}
                className="grid size-8 place-items-center rounded-full text-ink-soft transition hover:bg-hover hover:text-ink"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {summary?.mutedUntil && (
              <p role="status" className="rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">
                You are muted until {localizeTimes(summary.mutedUntil)}. You can read, but not write.
              </p>
            )}
            <div role="tablist" aria-label="Inbox sections" className="flex gap-1">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => openTab(t.id)}
                  className={`flex items-center rounded-full px-3 py-1 text-xs transition ${tab === t.id ? 'bg-brand/25 font-medium text-ink' : 'text-ink-soft hover:bg-hover hover:text-ink'}`}
                >
                  {t.label}
                  <Badge count={t.count} />
                </button>
              ))}
            </div>
          </header>
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-2">
            {tab === 'messages' && <Messages />}
            {tab === 'friends' && <Friends />}
            {tab === 'requests' && <Requests />}
          </div>
        </>
      )}
    </aside>
  )
}
