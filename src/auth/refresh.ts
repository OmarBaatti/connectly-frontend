import { API_BASE } from '../api/base'
import type { components } from '../api/schema'
import { useSession } from './session'

let inFlight: Promise<boolean> | null = null

/**
 * Trades the refresh cookie for a new access token. Calls made at the same moment share one request,
 * because the cookie rotates on use and a second request would arrive with an already used token.
 * Resolves to true when there is a fresh session. A rejected cookie ends the session; a network failure
 * does not, since the user may simply be offline for a moment.
 */
export function refreshSession(): Promise<boolean> {
  inFlight ??= requestNewToken().finally(() => {
    inFlight = null
  })
  return inFlight
}

async function requestNewToken(): Promise<boolean> {
  try {
    // Plain fetch, not the API client: the client calls this function when a request is refused.
    const response = await fetch(new Request(`${API_BASE}/api/auth/refresh`, { method: 'POST' }))
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) useSession.getState().clear()
      return false
    }
    const data = (await response.json()) as components['schemas']['AuthResponse']
    if (!data.token || !data.user) return false
    useSession.getState().setSession(data.token, data.user)
    return true
  } catch {
    return false
  }
}

/**
 * Run once before the first screen: brings back the login of a returning visitor from the refresh cookie. It always
 * asks, because the cookie is the only record of a login: the page keeps no flag of its own, so a login made on
 * another address of the same site, or before site data was cleared, is found too. A first-time visitor just gets
 * a quick refusal and sees the login page.
 */
export async function restoreSession(): Promise<void> {
  if (!useSession.getState().token) await refreshSession()
}
