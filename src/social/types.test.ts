import { describe, expect, it } from 'vitest'
import friends from './fixtures/friends.json'
import inbox from './fixtures/inbox-unread.json'
import messages from './fixtures/messages.json'
import incoming from './fixtures/requests-incoming.json'
import outgoing from './fixtures/requests-outgoing.json'
import quiet from './fixtures/summary-quiet.json'
import unread from './fixtures/summary-unread.json'
import { badgeCount, badgeText, EMPTY_SUMMARY, toConversation, toDirectMessage, toFriend, toFriendRequest, toSummary } from './types'

/** A JSON import types the enums as plain strings; the server only ever sends the real values. */
const asRequest = (raw: unknown) => toFriendRequest(raw as Parameters<typeof toFriendRequest>[0])

/** These run on responses captured from the real backend, where every missing value is a JSON null. */
describe('social types with real backend responses', () => {
  it('reads the summary, with no mute as undefined', () => {
    expect(toSummary(unread)).toEqual({ unreadMessages: 2, unreadConversations: 1, incomingFriendRequests: 0, mutedUntil: undefined })
    expect(toSummary(quiet)).toEqual(EMPTY_SUMMARY)
  })

  it('treats a missing summary as nothing waiting', () => {
    expect(toSummary(undefined)).toEqual(EMPTY_SUMMARY)
  })

  it('reads an inbox row with its unread count and a missing picture as undefined', () => {
    const row = toConversation(inbox.content[0])
    expect(row.unreadCount).toBe(2)
    expect(row.with.profileImageUrl).toBeUndefined()
    expect(row.lastMessage).toEqual({ content: 'Are you there?', createdAt: inbox.content[0].lastMessage.createdAt, fromMe: false })
  })

  it('reads private messages as chat messages written by the sender', () => {
    const [newest] = messages.content.map(toDirectMessage)
    expect(newest.author.username).toBe(messages.content[0].sender.username)
    expect(newest.author.profileImageUrl).toBeUndefined()
    expect(newest.editedAt).toBeUndefined()
    expect(newest.reactions).toEqual([])
  })

  it('reads friend requests in both directions', () => {
    expect(asRequest(incoming.content[0]).direction).toBe('INCOMING')
    expect(asRequest(outgoing.content[0]).direction).toBe('OUTGOING')
    expect(asRequest(incoming.content[0]).user.username).toBe(incoming.content[0].user.username)
  })

  it('reads friends', () => {
    const friend = toFriend(friends.content[0])
    expect(friend.user.username).toBe(friends.content[0].user.username)
    expect(friend.since).toBe(friends.content[0].since)
  })
})

describe('the bell', () => {
  it('adds unread messages and waiting requests', () => {
    expect(badgeCount({ ...EMPTY_SUMMARY, unreadMessages: 3, incomingFriendRequests: 2 })).toBe(5)
  })

  it('counts conversations only through their messages', () => {
    expect(badgeCount({ ...EMPTY_SUMMARY, unreadConversations: 4 })).toBe(0)
  })

  it('caps the number that is shown', () => {
    expect(badgeText(7)).toBe('7')
    expect(badgeText(99)).toBe('99')
    expect(badgeText(100)).toBe('99+')
  })
})
