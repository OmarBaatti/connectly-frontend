import { describe, expect, it } from 'vitest'
import { append, mergeLatest, prependOlder, remove, replace, withReactions } from './merge'
import type { ChatMessage } from './types'

const msg = (id: number, content = `m${id}`): ChatMessage => ({
  id,
  content,
  createdAt: '2026-01-01T10:00:00Z',
  author: { id: 1, username: 'omar' },
  reactions: [],
})
const ids = (list: ChatMessage[]) => list.map((m) => m.id)

describe('mergeLatest', () => {
  it('starts from the newest page', () => {
    expect(ids(mergeLatest([], [msg(8), msg(9), msg(10)]))).toEqual([8, 9, 10])
  })

  it('keeps older messages that slid out of the newest page', () => {
    const known = [msg(1), msg(2), msg(3), msg(4)]
    expect(ids(mergeLatest(known, [msg(3), msg(4), msg(5)]))).toEqual([1, 2, 3, 4, 5])
  })

  it('takes the newest page as the truth for its own range: edits show, deleted messages go', () => {
    const known = [msg(1), msg(2), msg(3), msg(4)]
    const result = mergeLatest(known, [msg(2, 'edited'), msg(4)])
    expect(ids(result)).toEqual([1, 2, 4])
    expect(result[1].content).toBe('edited')
  })

  it('keeps a message that is newer than the page, for example one just sent', () => {
    expect(ids(mergeLatest([msg(1), msg(2), msg(3)], [msg(1), msg(2)]))).toEqual([1, 2, 3])
  })

  it('shows an empty room when the page is empty', () => {
    expect(mergeLatest([msg(1)], [])).toEqual([])
  })
})

describe('other updates', () => {
  it('prepends an older page without repeating messages', () => {
    expect(ids(prependOlder([msg(5), msg(6)], [msg(3), msg(4), msg(5)]))).toEqual([3, 4, 5, 6])
  })

  it('appends a new message once', () => {
    const list = append([msg(1)], msg(2))
    expect(ids(append(list, msg(2)))).toEqual([1, 2])
  })

  it('replaces, removes and re-reacts one message', () => {
    const list = [msg(1), msg(2)]
    expect(replace(list, msg(2, 'new'))[1].content).toBe('new')
    expect(ids(remove(list, 1))).toEqual([2])
    expect(withReactions(list, 1, [{ emoji: '👍', count: 1, reactedByMe: true }])[0].reactions).toHaveLength(1)
    expect(withReactions(list, 1, [])[1]).toBe(list[1])
  })
})
