import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restoreSession } from '../auth/refresh'
import { useSession } from '../auth/session'
import { api } from './client'

const user = { id: 1, username: 'omar' }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A fake backend: "old" tokens are expired, "new" ones work, and the refresh cookie is always accepted. */
function backend(options: { refreshStatus?: number } = {}) {
  const calls: string[] = []
  const fake = vi.fn(async (input: Request) => {
    const path = new URL(input.url).pathname
    calls.push(path)
    if (path === '/api/auth/refresh') {
      return options.refreshStatus && options.refreshStatus !== 200
        ? json({ message: 'Session expired. Please log in again.' }, options.refreshStatus)
        : json({ token: 'new', expiresInSeconds: 900, user })
    }
    return input.headers.get('Authorization') === 'Bearer new' ? json(user) : json({ message: 'expired' }, 401)
  })
  vi.stubGlobal('fetch', fake)
  return { calls, fake }
}

describe('API client', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('sends the access token with every request', async () => {
    useSession.getState().setSession('new', user)
    const { fake } = backend()

    await api.GET('/api/auth/me')

    expect(fake.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer new')
  })

  it('refreshes an expired token and repeats the request without the user noticing', async () => {
    useSession.getState().setSession('old', user)
    const { calls } = backend()

    const { data, response } = await api.GET('/api/auth/me')

    expect(response.status).toBe(200)
    expect(data).toEqual(user)
    expect(calls).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me'])
    expect(useSession.getState().token).toBe('new')
  })

  it('repeats a request with a body intact', async () => {
    useSession.getState().setSession('old', user)
    const bodies: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: Request) => {
        if (new URL(input.url).pathname === '/api/auth/refresh') return json({ token: 'new', user })
        bodies.push(await input.clone().text())
        return input.headers.get('Authorization') === 'Bearer new' ? json({ ok: true }) : json({}, 401)
      }),
    )

    await api.PUT('/api/users/me/password', { body: { currentPassword: 'a', newPassword: 'b' } })

    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toBe(bodies[0])
    expect(bodies[1]).toContain('currentPassword')
  })

  it('shares one refresh between requests that fail at the same time', async () => {
    useSession.getState().setSession('old', user)
    const { calls } = backend()

    await Promise.all([api.GET('/api/auth/me'), api.GET('/api/auth/me'), api.GET('/api/auth/me')])

    expect(calls.filter((path) => path === '/api/auth/refresh')).toHaveLength(1)
  })

  it('ends the session when the refresh cookie is rejected', async () => {
    useSession.getState().setSession('old', user)
    backend({ refreshStatus: 401 })

    const { response } = await api.GET('/api/auth/me')

    expect(response.status).toBe(401)
    expect(useSession.getState().token).toBeNull()
  })

  it('keeps the session when the refresh fails only because the network is down', async () => {
    useSession.getState().setSession('old', user)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: Request) => {
        if (new URL(input.url).pathname === '/api/auth/refresh') throw new TypeError('offline')
        return json({}, 401)
      }),
    )

    await api.GET('/api/auth/me')

    expect(useSession.getState().token).toBe('old')
  })

  it('does not try to refresh a failed login', async () => {
    const { calls } = backend()
    vi.stubGlobal('fetch', vi.fn(async (input: Request) => {
      calls.push(new URL(input.url).pathname)
      return json({ message: 'Invalid email or password' }, 401)
    }))

    const { response } = await api.POST('/api/auth/login', { body: { email: 'a@b.dev', password: 'x' } })

    expect(response.status).toBe(401)
    expect(calls).toEqual(['/api/auth/login'])
  })
})

describe('restoreSession', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().clear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('logs a returning visitor back in from the refresh cookie alone, with nothing stored by the page', async () => {
    backend()

    await restoreSession()

    expect(useSession.getState().token).toBe('new')
    expect(localStorage.length).toBe(0)
  })

  it('leaves a first-time visitor logged out when the server has no cookie for them', async () => {
    backend({ refreshStatus: 401 })

    await expect(restoreSession()).resolves.toBeUndefined()

    expect(useSession.getState().token).toBeNull()
  })

  it('does not ask again when there is already a session', async () => {
    useSession.getState().setSession('already', user)
    const { fake } = backend()

    await restoreSession()

    expect(fake).not.toHaveBeenCalled()
  })
})
