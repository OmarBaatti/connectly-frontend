import { beforeEach, describe, expect, it } from 'vitest'
import { hasSessionHint, useSession } from './session'

const user = { id: 1, username: 'omar', email: 'omar@test.dev' }

describe('session store', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().clear()
  })

  it('keeps the token in memory only, never in storage', () => {
    useSession.getState().setSession('abc', user)

    expect(useSession.getState().token).toBe('abc')
    expect(useSession.getState().user?.username).toBe('omar')
    expect(JSON.stringify({ ...localStorage })).not.toContain('abc')
  })

  it('remembers only that this browser had a login', () => {
    expect(hasSessionHint()).toBe(false)
    useSession.getState().setSession('abc', user)
    expect(hasSessionHint()).toBe(true)
  })

  it('forgets everything on clear', () => {
    useSession.getState().setSession('abc', user)
    useSession.getState().clear()

    expect(useSession.getState().token).toBeNull()
    expect(hasSessionHint()).toBe(false)
  })

  it('still works when storage throws', () => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(() => useSession.getState().setSession('abc', user)).not.toThrow()
      expect(useSession.getState().token).toBe('abc')
    } finally {
      Storage.prototype.setItem = original
    }
  })
})
