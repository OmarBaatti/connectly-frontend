/** The backend answers every error with the same JSON shape; this mirrors the parts the UI uses. */
export interface ApiProblem {
  status?: number
  message?: string
  violations?: { field?: string; message?: string }[]
}

export class ApiFailure extends Error {
  readonly status: number
  readonly violations: Record<string, string>

  constructor(problem: unknown, status: number) {
    const p = (typeof problem === 'object' && problem !== null ? problem : {}) as ApiProblem
    super(p.message ?? 'Something went wrong. Try again.')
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
