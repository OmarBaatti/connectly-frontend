import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../../api/client'
import { ApiFailure, describeError } from '../../api/errors'
import { request } from '../../api/request'
import { login } from '../../auth/authApi'
import { useSession } from '../../auth/session'
import { Button, FormMessage } from '../../components/Button'
import { Field } from '../../components/Field'

export function SecurityTab() {
  const email = useSession((s) => s.user?.email)
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [mismatch, setMismatch] = useState(false)

  const change = useMutation({
    mutationFn: async () => {
      await request(api.PUT('/api/users/me/password', { body: { currentPassword: form.current, newPassword: form.next } }))
      // Changing the password ends every login session, this one included, so we sign straight back in.
      if (email) await login({ email, password: form.next })
    },
    onSuccess: () => setForm({ current: '', next: '', confirm: '' }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const same = form.next === form.confirm
    setMismatch(!same)
    if (same) change.mutate()
  }

  const problems = change.error instanceof ApiFailure ? change.error.violations : {}
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) => {
    setMismatch(false)
    setForm((current) => ({ ...current, [name]: e.target.value }))
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex max-w-md flex-col gap-4">
        <Field label="Current password" type="password" autoComplete="current-password" required value={form.current} onChange={set('current')} error={problems.currentPassword} />
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          value={form.next}
          onChange={set('next')}
          error={problems.newPassword}
          hint="8 to 72 characters, with at least one letter and one digit."
        />
        <Field
          label="Repeat the new password"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirm}
          onChange={set('confirm')}
          error={mismatch ? 'The two passwords are different.' : undefined}
        />
        <FormMessage
          error={change.isError && Object.keys(problems).length === 0 ? describeError(change.error) : null}
          success={change.isSuccess ? 'Password changed. You were logged out of your other devices.' : null}
        />
        <Button type="submit" disabled={change.isPending} className="self-start">
          {change.isPending ? 'Changing…' : 'Change password'}
        </Button>
      </form>
      <p className="max-w-md text-sm text-ink-soft">
        Changing your password logs you out everywhere else. Your sessions stay valid for 30 days of use, and anyone who
        copies one of them is locked out as soon as the real one is used again.
      </p>
    </div>
  )
}
