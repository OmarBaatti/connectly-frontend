import { beforeEach, describe, expect, it } from 'vitest'
import { useSession } from './session'

const user = { id: 1, username: 'omar', email: 'omar@test.dev' }

describe('session store', () => {
  beforeEach(() => {
    localStorage.clear()
    useSession.getState().clear()
  })

  it('keeps the token and user after logging in', () => {
    useSession.getState().setSession('abc', user, 3600)

    expect(useSession.getState().token).toBe('abc')
    expect(useSession.getState().user?.username).toBe('omar')
    expect(JSON.parse(localStorage.getItem('connectly.session')!).token).toBe('abc')
  })

  it('forgets everything on clear', () => {
    useSession.getState().setSession('abc', user, 3600)
    useSession.getState().clear()

    expect(useSession.getState().token).toBeNull()
    expect(localStorage.getItem('connectly.session')).toBeNull()
  })

  it('still works when storage throws', () => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(() => useSession.getState().setSession('abc', user, 3600)).not.toThrow()
      expect(useSession.getState().token).toBe('abc')
    } finally {
      Storage.prototype.setItem = original
    }
  })
})
