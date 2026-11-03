/** The backend answers every error with the same JSON shape; this mirrors the parts the UI uses. */
export interface ApiProblem {
  status?: number
  message?: string
  violations?: { field?: string; message?: string }[]
}

/** Used when the answer is not our JSON error shape (for example a proxy or a CORS refusal). */
function fallbackMessage(status: number): string {
  if (status === 403) return 'The server refused the request.'
  if (status === 502 || status === 503 || status === 504) return 'The server is not responding. Is the backend running?'
  if (status === 429) return 'Too many attempts. Wait a moment and try again.'
  return 'Something went wrong. Try again.'
}

export class ApiFailure extends Error {
  readonly status: number
  readonly violations: Record<string, string>

  constructor(problem: unknown, status: number) {
    const p = (typeof problem === 'object' && problem !== null ? problem : {}) as ApiProblem
    super(p.message ?? fallbackMessage(status))
    this.status = status
    this.violations = Object.fromEntries(
      (p.violations ?? []).filter((v) => v.field && v.message).map((v) => [v.field as string, v.message as string]),
    )
  }
}

/** A user-facing sentence for any thrown value, including a server that cannot be reached. */
export function describeError(error: unknown): string {
  if (error instanceof ApiFailure) return error.message
  if (error instanceof TypeError) return 'Cannot reach the server. Check your connection and try again.'
  return 'Something went wrong. Try again.'
}
