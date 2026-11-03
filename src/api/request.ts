import { ApiFailure } from './errors'

/**
 * Turns the client's `{ data, error, response }` result into a value or a thrown ApiFailure, which is what
 * mutations and queries expect. Answers without a body (204) give `undefined`.
 */
export async function request<T>(
  result: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T | undefined> {
  const { data, error, response } = await result
  if (!response.ok) throw new ApiFailure(error, response.status)
  return data
}
