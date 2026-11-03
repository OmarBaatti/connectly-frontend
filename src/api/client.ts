import createClient, { type Middleware } from 'openapi-fetch'
import { useSession } from '../auth/session'
import type { paths } from './schema'

const auth: Middleware = {
  onRequest({ request }) {
    const { token } = useSession.getState()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  onResponse({ response }) {
    // A rejected token (expired, or the account was banned) ends the session; the router then shows the login page.
    const { token, clear } = useSession.getState()
    if (response.status === 401 && token) clear()
    return response
  },
}

/** Typed client generated from the backend's OpenAPI description (see `npm run api:types`). */
export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_URL ?? window.location.origin,
  // Looked up on every call (not captured once) so tests can replace fetch.
  fetch: (request) => fetch(request),
})
api.use(auth)
