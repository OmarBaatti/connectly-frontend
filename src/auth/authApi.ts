import { API_BASE } from '../api/base'
import { api } from '../api/client'
import { ApiFailure } from '../api/errors'
import type { components } from '../api/schema'
import { useSession } from './session'

type RegisterBody = components['schemas']['RegisterRequest']
type LoginBody = components['schemas']['LoginRequest']

function startSession(auth: components['schemas']['AuthResponse']) {
  if (!auth.token || !auth.user) throw new ApiFailure(undefined, 500)
  useSession.getState().setSession(auth.token, auth.user)
}

export async function login(body: LoginBody) {
  const { data, error, response } = await api.POST('/api/auth/login', { body })
  if (!data) throw new ApiFailure(error, response.status)
  startSession(data)
}

export async function register(body: RegisterBody) {
  const { data, error, response } = await api.POST('/api/auth/register', { body })
  if (!data) throw new ApiFailure(error, response.status)
  startSession(data)
}

/** Ends the session on the server (so the refresh cookie stops working) and then here. */
export async function logout() {
  try {
    await fetch(new Request(`${API_BASE}/api/auth/logout`, { method: 'POST' }))
  } catch {
    /* offline: the local session still ends, the server-side one expires by itself */
  }
  useSession.getState().clear()
}
