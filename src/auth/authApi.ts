import { api } from '../api/client'
import { ApiFailure } from '../api/errors'
import type { components } from '../api/schema'
import { useSession } from './session'

type RegisterBody = components['schemas']['RegisterRequest']
type LoginBody = components['schemas']['LoginRequest']

function startSession(auth: components['schemas']['AuthResponse']) {
  if (!auth.token || !auth.user) throw new ApiFailure(undefined, 500)
  useSession.getState().setSession(auth.token, auth.user, auth.expiresInSeconds ?? 3600)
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

export function logout() {
  useSession.getState().clear()
}
