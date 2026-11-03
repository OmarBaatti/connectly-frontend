import { useMutation } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { api } from '../../api/client'
import { ApiFailure, describeError } from '../../api/errors'
import { request } from '../../api/request'
import { useSession } from '../../auth/session'
import { Avatar } from '../../components/Avatar'
import { Button, FormMessage } from '../../components/Button'
import { Field } from '../../components/Field'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

export function ProfileTab() {
  const user = useSession((s) => s.user)
  const setUser = useSession((s) => s.setUser)
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    username: user?.username ?? '',
  })
  const [fileError, setFileError] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const save = useMutation({
    mutationFn: () =>
      request(api.PATCH('/api/users/me', { body: { ...form, username: form.username.trim() } })),
    onSuccess: (updated) => updated && setUser(updated),
  })

  const upload = useMutation({
    mutationFn: (file: File) =>
      request(
        api.POST('/api/users/me/profile-image', {
          // The generated type calls the file a string; the serializer sends it as a multipart file.
          body: { file: file as unknown as string },
          bodySerializer: () => {
            const data = new FormData()
            data.append('file', file)
            return data
          },
        }),
      ),
    onSuccess: (updated) => updated && setUser(updated),
  })

  const remove = useMutation({
    mutationFn: () => request(api.DELETE('/api/users/me/profile-image')),
    onSuccess: (updated) => updated && setUser(updated),
  })

  function choose(file: File | undefined) {
    setFileError(null)
    if (!file) return
    // The server checks the real bytes; this only saves a pointless upload.
    if (!IMAGE_TYPES.includes(file.type)) return setFileError('Choose a JPEG, PNG, GIF or WebP image.')
    if (file.size > MAX_IMAGE_BYTES) return setFileError('The image must be 5 MB or smaller.')
    upload.mutate(file)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  const problems = save.error instanceof ApiFailure ? save.error.violations : {}
  const photoError = fileError ?? (upload.isError ? describeError(upload.error) : remove.isError ? describeError(remove.error) : null)
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [name]: e.target.value }))

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="photo-heading" className="flex items-center gap-5">
        <Avatar user={user} size={88} />
        <div className="flex flex-col gap-2">
          <h2 id="photo-heading" className="text-sm font-medium text-ink-soft">
            Profile photo
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" disabled={upload.isPending} onClick={() => picker.current?.click()}>
              {upload.isPending ? 'Uploading…' : 'Upload a photo'}
            </Button>
            {user?.profileImageUrl && (
              <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Remove
              </Button>
            )}
          </div>
          <input
            ref={picker}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            className="sr-only"
            aria-label="Choose a profile photo"
            onChange={(e) => {
              choose(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <FormMessage error={photoError} />
        </div>
      </section>

      <form onSubmit={submit} className="flex max-w-md flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" required value={form.firstName} onChange={set('firstName')} error={problems.firstName} />
          <Field label="Last name" required value={form.lastName} onChange={set('lastName')} error={problems.lastName} />
        </div>
        <Field label="Username" required value={form.username} onChange={set('username')} error={problems.username} />
        <Field label="Email" value={user?.email ?? ''} disabled hint="Your email cannot be changed yet." readOnly />
        <FormMessage
          error={save.isError && Object.keys(problems).length === 0 ? describeError(save.error) : null}
          success={save.isSuccess ? 'Saved.' : null}
        />
        <Button type="submit" disabled={save.isPending} className="self-start">
          {save.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </div>
  )
}
