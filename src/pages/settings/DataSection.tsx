import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../../api/client'
import { describeError } from '../../api/errors'
import { request } from '../../api/request'
import { useSession } from '../../auth/session'
import { Button, FormMessage } from '../../components/Button'
import { downloadJson, exportFilename } from '../../account/download'
import { Field } from '../../components/Field'

function Export() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function run() {
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      downloadJson(await request(api.GET('/api/users/me/export')), exportFilename())
      setDone(true)
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="export-title" className="flex flex-col gap-3">
      <h2 id="export-title" className="font-medium">
        Download your data
      </h2>
      <p className="text-sm text-ink-soft">
        One file with your profile, location settings, friends, the messages you wrote and the reactions you gave. It includes the real place you set, which no one else can see.
      </p>
      <Button variant="ghost" className="self-start" disabled={busy} onClick={run}>
        {busy ? 'Preparing…' : 'Download my data'}
      </Button>
      <FormMessage error={error} success={done ? 'Your file was downloaded.' : null} />
    </section>
  )
}

function Delete() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isAdmin = useSession((s) => s.user?.role === 'ADMIN')
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await request(api.DELETE('/api/users/me', { body: { password } }))
      useSession.getState().clear()
      queryClient.clear()
      navigate('/login', { replace: true })
    } catch (e) {
      setError(describeError(e))
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="delete-title" className="flex flex-col gap-3 rounded-2xl border border-danger/40 p-4">
      <h2 id="delete-title" className="font-medium text-danger">
        Delete your account
      </h2>
      <p className="text-sm text-ink-soft">
        Your name, email, picture, location, friends and reactions are erased and your messages are replaced by &ldquo;[deleted]&rdquo;. This cannot be undone.
      </p>
      {isAdmin ? (
        <p className="text-sm text-ink-soft">Admins cannot delete their own account. Ask another admin to change your role first.</p>
      ) : !open ? (
        <Button variant="danger" className="self-start" onClick={() => setOpen(true)}>
          Delete my account…
        </Button>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3" aria-label="Delete account">
          <Field label="Your password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Asked again to be sure it is you." />
          <FormMessage error={error} />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={busy || password === ''}>
              {busy ? 'Deleting…' : 'Delete permanently'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false)
                setPassword('')
                setError(null)
              }}
            >
              Keep my account
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}

/** What a person can do with their own data: take a copy, or have it deleted. */
export function DataSection() {
  return (
    <div className="flex flex-col gap-8 border-t border-edge pt-6">
      <Export />
      <Delete />
    </div>
  )
}
