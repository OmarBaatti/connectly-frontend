import { describe, expect, it } from 'vitest'
import { ApiFailure, describeError } from './errors'

describe('ApiFailure', () => {
  it('uses the message and field errors of the backend', () => {
    const failure = new ApiFailure(
      { status: 400, message: 'Validation failed', violations: [{ field: 'password', message: 'too short' }] },
      400,
    )

    expect(failure.message).toBe('Validation failed')
    expect(failure.violations).toEqual({ password: 'too short' })
  })

  it('explains answers that are not in the backend format', () => {
    expect(new ApiFailure(undefined, 403).message).toBe('The server refused the request.')
    expect(new ApiFailure(undefined, 502).message).toContain('backend running')
    expect(new ApiFailure('Invalid CORS request', 403).message).toBe('The server refused the request.')
    expect(new ApiFailure(undefined, 500).message).toBe('Something went wrong. Try again.')
  })
})

describe('describeError', () => {
  it('reports an unreachable server', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toContain('Cannot reach the server')
  })
})
