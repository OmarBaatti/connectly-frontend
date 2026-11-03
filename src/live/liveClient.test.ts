import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultBackoff, LiveClient, type LiveNotice, type LiveStatus, type SocketLike } from './liveClient'

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  sent: Record<string, unknown>[] = []
  closed = false
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close() {
    this.closed = true
  }
  // What the server does.
  open() {
    this.onopen?.()
  }
  say(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
  drop() {
    this.onclose?.()
  }
}

function setup(token: string | null = 'tok') {
  const sockets: FakeSocket[] = []
  const notices: LiveNotice[] = []
  const statuses: LiveStatus[] = []
  const client = new LiveClient({
    url: 'ws://x/ws',
    getToken: () => token,
    onNotice: (n) => notices.push(n),
    onStatus: (s) => statuses.push(s),
    open: () => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket
    },
    backoff: (failures) => 1000 * (failures + 1),
    pingEveryMs: 30_000,
  })
  return { client, sockets, notices, statuses }
}

describe('LiveClient', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('signs in with the token as its first message and is live once the server says ready', () => {
    const { client, sockets, statuses } = setup()
    client.start()
    sockets[0].open()

    expect(sockets[0].sent).toEqual([{ type: 'auth', token: 'tok' }])
    expect(statuses).toEqual(['connecting'])

    sockets[0].say({ type: 'ready' })
    expect(statuses).toEqual(['connecting', 'live'])
  })

  it('does not connect without a login', () => {
    const { client, sockets, statuses } = setup(null)
    client.start()
    expect(sockets).toHaveLength(0)
    expect(statuses).toEqual(['off'])
  })

  it('passes the three kinds of notice on', () => {
    const { client, sockets, notices } = setup()
    client.start()
    sockets[0].open()
    sockets[0].say({ type: 'ready' })

    sockets[0].say({ type: 'room', roomId: 5 })
    sockets[0].say({ type: 'conversation', conversationId: 9 })
    sockets[0].say({ type: 'notifications' })

    expect(notices).toEqual([{ type: 'room', roomId: 5 }, { type: 'conversation', conversationId: 9 }, { type: 'notifications' }])
  })

  it('ignores notices it does not know, malformed ones, and ones with a wrong shape', () => {
    const { client, sockets, notices } = setup()
    client.start()
    sockets[0].open()
    sockets[0].say({ type: 'typing' })
    sockets[0].say({ type: 'room', roomId: 'five' })
    sockets[0].onmessage?.({ data: 'not json' })
    expect(notices).toEqual([])
  })

  it('tells the server which room is open, now or as soon as it is ready, and again after a reconnection', () => {
    const { client, sockets } = setup()
    client.watch(5)
    client.start()
    sockets[0].open()
    sockets[0].say({ type: 'ready' })
    expect(sockets[0].sent).toContainEqual({ type: 'watch', roomId: 5 })

    client.watch(6)
    expect(sockets[0].sent).toContainEqual({ type: 'watch', roomId: 6 })

    sockets[0].drop()
    vi.advanceTimersByTime(1000)
    sockets[1].open()
    sockets[1].say({ type: 'ready' })
    expect(sockets[1].sent).toContainEqual({ type: 'watch', roomId: 6 })
  })

  it('does not send a watch before it is signed in', () => {
    const { client, sockets } = setup()
    client.start()
    sockets[0].open()
    client.watch(5)
    expect(sockets[0].sent).toEqual([{ type: 'auth', token: 'tok' }])
  })

  it('pings while connected so the user stays online', () => {
    const { client, sockets } = setup()
    client.start()
    sockets[0].open()
    sockets[0].say({ type: 'ready' })

    vi.advanceTimersByTime(65_000)

    expect(sockets[0].sent.filter((m) => m.type === 'ping')).toHaveLength(2)
  })

  it('reconnects after a drop, waiting longer after each failure and starting over once it is ready again', () => {
    const { client, sockets, statuses } = setup()
    client.start()
    sockets[0].drop()
    expect(statuses.at(-1)).toBe('connecting')
    vi.advanceTimersByTime(999)
    expect(sockets).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(sockets).toHaveLength(2)

    sockets[1].drop()
    vi.advanceTimersByTime(1999)
    expect(sockets).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(sockets).toHaveLength(3)

    sockets[2].open()
    sockets[2].say({ type: 'ready' })
    sockets[2].drop()
    vi.advanceTimersByTime(1000)
    expect(sockets).toHaveLength(4)
  })

  it('stops for good when asked: closes the socket, stops pinging and does not reconnect', () => {
    const { client, sockets, statuses } = setup()
    client.start()
    sockets[0].open()
    sockets[0].say({ type: 'ready' })

    client.stop()
    vi.advanceTimersByTime(120_000)

    expect(sockets[0].closed).toBe(true)
    expect(sockets).toHaveLength(1)
    expect(sockets[0].sent.filter((m) => m.type === 'ping')).toHaveLength(0)
    expect(statuses.at(-1)).toBe('off')
  })

  it('starts only once however often it is asked', () => {
    const { client, sockets } = setup()
    client.start()
    client.start()
    expect(sockets).toHaveLength(1)
  })
})

describe('defaultBackoff', () => {
  it('doubles from one second up to thirty', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 10].map(defaultBackoff)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000])
  })
})
