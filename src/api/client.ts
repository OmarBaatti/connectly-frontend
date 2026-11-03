import createClient, { type Middleware } from 'openapi-fetch'
import { refreshSession } from '../auth/refresh'
import { useSession } from '../auth/session'
import { API_BASE } from './base'
import type { paths } from './schema'

/** Copies of requests in flight, so one that is refused for an expired token can be sent again. */
const pending = new Map<string, Request>()

const auth: Middleware = {
  onRequest({ request, id }) {
    const { token } = useSession.getState()
    if (token) {
      pending.set(id, request.clone())
      request.headers.set('Authorization', `Bearer ${token}`)
    }
    return request
  },
  async onResponse({ response, id }) {
    const original = pending.get(id)
    pending.delete(id)
    // 401 on a request that carried a token: the access token expired (or was revoked).
    if (response.status !== 401 || !original) return response

    if (!(await refreshSession())) return response
    const retry = new Request(original)
    retry.headers.set('Authorization', `Bearer ${useSession.getState().token}`)
    return fetch(retry)
  },
  onError({ id }) {
    pending.delete(id)
  },
}

/** Typed client generated from the backend's OpenAPI description (see `npm run api:types`). */
export const api = createClient<paths>({
  baseUrl: API_BASE,
  // Looked up on every call (not captured once) so tests can replace fetch.
  fetch: (request) => fetch(request),
})
api.use(auth)
