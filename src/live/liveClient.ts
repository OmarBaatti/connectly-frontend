/** What the server announces. It never carries content: the app asks the REST endpoints for the change itself. */
export type LiveNotice = { type: 'room'; roomId: number } | { type: 'conversation'; conversationId: number } | { type: 'notifications' }

export type LiveStatus = 'off' | 'connecting' | 'live'

/** The part of the browser's WebSocket this client uses, so a test can stand in for it. */
export interface SocketLike {
  onopen: (() => void) | null
  onmessage: ((event: { data: string }) => void) | null
  onclose: (() => void) | null
  send(data: string): void
  close(): void
}

interface Options {
  url: string
  /** Read at every (re)connection, because the access token is replaced every 15 minutes. */
  getToken: () => string | null
  onNotice: (notice: LiveNotice) => void
  onStatus: (status: LiveStatus) => void
  open?: (url: string) => SocketLike
  /** Waits before reconnecting, in ms, after the given number of failed attempts in a row. */
  backoff?: (failures: number) => number
  pingEveryMs?: number
}

const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 30_000

/** 1 s, 2 s, 4 s ... up to 30 s. */
export const defaultBackoff = (failures: number) => Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** failures)

/**
 * One connection to `/ws`, kept alive: it signs in with the current token, tells the server which room is open,
 * pings so the user stays marked online, and reconnects with a growing pause when the connection drops. While it is
 * not live the app simply keeps polling, so a missing socket costs speed, never correctness.
 */
export class LiveClient {
  private socket: SocketLike | null = null
  private failures = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private pinger: ReturnType<typeof setInterval> | undefined
  private room: number | null = null
  private ready = false
  private stopped = true

  private readonly options: Options

  constructor(options: Options) {
    this.options = options
  }

  start() {
    if (!this.stopped) return
    this.stopped = false
    this.connect()
  }

  stop() {
    this.stopped = true
    clearTimeout(this.timer)
    clearInterval(this.pinger)
    const socket = this.socket
    this.socket = null
    this.ready = false
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = null
      socket.close()
    }
    this.options.onStatus('off')
  }

  /** The room whose changes to hear about (null for none). Sent again after every reconnection. */
  watch(roomId: number | null) {
    this.room = roomId
    if (this.ready) this.send({ type: 'watch', roomId })
  }

  private send(message: object) {
    this.socket?.send(JSON.stringify(message))
  }

  private connect() {
    const token = this.options.getToken()
    if (!token) {
      this.options.onStatus('off')
      return
    }
    this.options.onStatus('connecting')
    const open = this.options.open ?? ((url: string) => new WebSocket(url) as unknown as SocketLike)
    const socket = open(this.options.url)
    this.socket = socket
    socket.onopen = () => this.send({ type: 'auth', token })
    socket.onmessage = (event) => this.receive(event.data)
    socket.onclose = () => this.lost(socket)
  }

  private receive(data: string) {
    let notice: { type?: string } & Record<string, unknown>
    try {
      notice = JSON.parse(data)
    } catch {
      return
    }
    switch (notice.type) {
      case 'ready':
        this.ready = true
        this.failures = 0
        this.options.onStatus('live')
        if (this.room !== null) this.send({ type: 'watch', roomId: this.room })
        clearInterval(this.pinger)
        this.pinger = setInterval(() => this.send({ type: 'ping' }), this.options.pingEveryMs ?? 30_000)
        break
      case 'room':
        if (typeof notice.roomId === 'number') this.options.onNotice({ type: 'room', roomId: notice.roomId })
        break
      case 'conversation':
        if (typeof notice.conversationId === 'number') this.options.onNotice({ type: 'conversation', conversationId: notice.conversationId })
        break
      case 'notifications':
        this.options.onNotice({ type: 'notifications' })
        break
    }
  }

  private lost(socket: SocketLike) {
    if (this.stopped || socket !== this.socket) return
    this.socket = null
    this.ready = false
    clearInterval(this.pinger)
    this.options.onStatus('connecting')
    const wait = (this.options.backoff ?? defaultBackoff)(this.failures)
    this.failures += 1
    this.timer = setTimeout(() => this.connect(), wait)
  }
}
