import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiFailure, describeError } from '../api/errors'
import { register } from '../auth/authApi'
import { AuthLayout } from '../components/AuthLayout'
import { Field } from '../components/Field'

export function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ firstName: '', lastName: '', username: '', email: '', password: '' })

  const mutation = useMutation({
    mutationFn: () => register({ ...form, email: form.email.trim(), username: form.username.trim() }),
    onSuccess: () => navigate('/', { replace: true }),
  })

  const problems = mutation.error instanceof ApiFailure ? mutation.error.violations : {}
  // Field errors are shown next to their field; anything else (conflicts, rate limits) goes above the button.
  const general = mutation.isError && Object.keys(problems).length === 0 ? describeError(mutation.error) : null

  const set = (name: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [name]: e.target.value }))

  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <AuthLayout title="Create your account" subtitle="You choose how much of your location other people can see.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" autoComplete="given-name" required value={form.firstName} onChange={set('firstName')} error={problems.firstName} />
          <Field label="Last name" autoComplete="family-name" required value={form.lastName} onChange={set('lastName')} error={problems.lastName} />
        </div>
        <Field label="Username" autoComplete="username" required value={form.username} onChange={set('username')} error={problems.username} />
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} error={problems.email} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={form.password}
          onChange={set('password')}
          error={problems.password}
          hint="8 to 72 characters, with at least one letter and one digit."
        />
        {general && (
          <p role="alert" className="text-sm text-danger">
            {general}
          </p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-xl bg-brand px-4 py-2.5 font-semibold text-brand-ink transition hover:brightness-110 disabled:opacity-60"
        >
          {mutation.isPending ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
