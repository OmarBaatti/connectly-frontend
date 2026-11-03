import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { LIVE_POLL_MS, useLiveStatus } from './liveStatus'
import { applyNotice, socketUrl } from './useLive'

function spy() {
  const client = new QueryClient()
  const keys: unknown[][] = []
  vi.spyOn(client, 'invalidateQueries').mockImplementation(async (filters) => {
    keys.push(filters?.queryKey as unknown[])
  })
  return { client, keys }
}

describe('applyNotice', () => {
  it('refreshes only the chat of the room that changed', () => {
    const { client, keys } = spy()
    applyNotice(client, { type: 'room', roomId: 5 })
    expect(keys).toEqual([['room-chat', 5]])
  })

  it('refreshes a conversation, the inbox and the bell', () => {
    const { client, keys } = spy()
    applyNotice(client, { type: 'conversation', conversationId: 9 })
    expect(keys).toEqual([['conversation-chat', 9], ['inbox'], ['notifications']])
  })

  it('refreshes everything a friend request or a read can change', () => {
    const { client, keys } = spy()
    applyNotice(client, { type: 'notifications' })
    expect(keys.map((k) => k[0])).toEqual(['notifications', 'inbox', 'friends', 'friend-requests', 'people', 'profile'])
  })
})

describe('socketUrl', () => {
  it('uses ws for http and wss for https, on the API host', () => {
    expect(socketUrl('http://localhost:4180')).toBe('ws://localhost:4180/ws')
    expect(socketUrl('https://api.connectly.example')).toBe('wss://api.connectly.example/ws')
  })
})

describe('polling while live', () => {
  it('keeps the fast interval until the socket is live, then only a slow safety net', async () => {
    const { usePollMs } = await import('./liveStatus')
    const { renderHook, act } = await import('@testing-library/react')
    const { result } = renderHook(() => usePollMs(4000))
    expect(result.current).toBe(4000)

    act(() => useLiveStatus.getState().set('live'))
    expect(result.current).toBe(LIVE_POLL_MS)

    act(() => useLiveStatus.getState().set('connecting'))
    expect(result.current).toBe(4000)
    act(() => useLiveStatus.getState().set('off'))
  })
})
