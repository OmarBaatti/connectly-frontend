import { useRef, useState, type FormEvent } from 'react'
import { ApiFailure, describeError } from '../../api/errors'
import { Button, FormMessage } from '../../components/Button'
import { Field } from '../../components/Field'
import { SubjectIcon } from '../../subjects/SubjectIcon'
import { MAX_EMOJI_LENGTH, type Subject } from '../../subjects/types'
import { useSubjectAdmin, useSubjects } from '../../subjects/useSubjects'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** The problem with a chosen file, or null when it looks fine (the server checks the real bytes anyway). */
function problemWith(file: File | undefined): string | null {
  if (!file) return null
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPEG, PNG, GIF or WebP image.'
  if (file.size > MAX_IMAGE_BYTES) return 'The image must be 5 MB or smaller.'
  return null
}

function CreateForm() {
  const { create } = useSubjectAdmin()
  const [form, setForm] = useState({ name: '', description: '', emoji: '' })
  const [file, setFile] = useState<File | undefined>()
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const problems = create.error instanceof ApiFailure ? create.error.violations : {}
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value }))

  function submit(event: FormEvent) {
    event.preventDefault()
    if (fileProblem) return
    create.mutate(
      { input: { name: form.name.trim(), description: form.description.trim() || undefined, emoji: form.emoji.trim() || undefined }, file },
      {
        onSuccess: () => {
          setForm({ name: '', description: '', emoji: '' })
          setFile(undefined)
          if (picker.current) picker.current.value = ''
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="flex max-w-md flex-col gap-3 rounded-2xl border border-edge p-4" aria-label="New subject">
      <h2 className="text-sm font-medium">New subject</h2>
      <Field label="Name" required minLength={2} maxLength={50} value={form.name} onChange={set('name')} error={problems.name} />
      <Field label="Description" maxLength={255} value={form.description} onChange={set('description')} error={problems.description} />
      <Field
        label="Icon (emoji)"
        maxLength={MAX_EMOJI_LENGTH}
        value={form.emoji}
        onChange={set('emoji')}
        error={problems.emoji}
        hint="Shown until an image is uploaded. Paste any emoji."
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-subject-image" className="text-sm font-medium text-ink-soft">
          Image (optional)
        </label>
        <input
          id="new-subject-image"
          ref={picker}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          className="text-sm text-ink-soft file:mr-3 file:rounded-lg file:border file:border-edge file:bg-transparent file:px-3 file:py-1.5 file:text-ink"
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            setFileProblem(problemWith(chosen))
            setFile(chosen)
          }}
        />
        <FormMessage error={fileProblem} />
      </div>
      <FormMessage
        error={create.isError && Object.keys(problems).length === 0 ? describeError(create.error) : null}
        success={create.isSuccess ? 'Subject created.' : null}
      />
      <Button type="submit" className="self-start" disabled={create.isPending || fileProblem !== null}>
        {create.isPending ? 'Creating…' : 'Create subject'}
      </Button>
    </form>
  )
}

function SubjectRow({ subject }: { subject: Subject }) {
  const { update, remove, uploadImage, removeImage } = useSubjectAdmin()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [form, setForm] = useState({ name: subject.name, description: subject.description ?? '', emoji: subject.emoji ?? '' })
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const problems = update.error instanceof ApiFailure ? update.error.violations : {}
  const failure = [update, remove, uploadImage, removeImage].find((m) => m.isError)
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value }))

  function save(event: FormEvent) {
    event.preventDefault()
    update.mutate(
      { id: subject.id, input: { name: form.name.trim(), description: form.description.trim() || undefined, emoji: form.emoji.trim() || undefined } },
      { onSuccess: () => setEditing(false) },
    )
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-edge p-3">
      <div className="flex items-center gap-3">
        <SubjectIcon subject={subject} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{subject.name}</p>
          {subject.description && <p className="truncate text-xs text-ink-soft">{subject.description}</p>}
        </div>
      </div>

      {editing && (
        <form onSubmit={save} className="flex flex-col gap-3" aria-label={`Edit ${subject.name}`}>
          <Field label="Name" required minLength={2} maxLength={50} value={form.name} onChange={set('name')} error={problems.name} />
          <Field label="Description" maxLength={255} value={form.description} onChange={set('description')} error={problems.description} />
          <Field label="Icon (emoji)" maxLength={MAX_EMOJI_LENGTH} value={form.emoji} onChange={set('emoji')} error={problems.emoji} />
          <div className="flex gap-2">
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {!editing && (
          <Button variant="ghost" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
        <Button variant="ghost" disabled={uploadImage.isPending} onClick={() => picker.current?.click()}>
          {uploadImage.isPending ? 'Uploading…' : subject.imageUrl ? 'Replace image' : 'Upload image'}
        </Button>
        {subject.imageUrl && (
          <Button variant="ghost" disabled={removeImage.isPending} onClick={() => removeImage.mutate(subject.id)}>
            Remove image
          </Button>
        )}
        {confirming ? (
          <>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(subject.id, { onSettled: () => setConfirming(false) })}>
              Delete for good
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
        <input
          ref={picker}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          className="sr-only"
          aria-label={`Image for ${subject.name}`}
          onChange={(e) => {
            const chosen = e.target.files?.[0]
            const problem = problemWith(chosen)
            setFileProblem(problem)
            if (chosen && !problem) uploadImage.mutate({ id: subject.id, file: chosen })
            e.target.value = ''
          }}
        />
      </div>
      <FormMessage error={fileProblem ?? (failure && Object.keys(problems).length === 0 ? describeError(failure.error) : null)} />
    </li>
  )
}

/** For admins: the subjects everyone sees in the menu, with their icons. */
export function SubjectsTab() {
  const subjects = useSubjects()

  return (
    <div className="flex flex-col gap-6">
      <CreateForm />
      <section aria-labelledby="all-subjects" className="flex max-w-2xl flex-col gap-3">
        <h2 id="all-subjects" className="text-sm font-medium">
          All subjects
        </h2>
        {subjects.isPending && <p className="text-sm text-ink-soft">Loading…</p>}
        {subjects.isError && <FormMessage error={describeError(subjects.error)} />}
        <ul className="flex flex-col gap-3">
          {subjects.data?.map((subject) => (
            <SubjectRow key={subject.id} subject={subject} />
          ))}
        </ul>
        <p className="text-xs text-ink-soft">A subject whose chat has messages cannot be deleted.</p>
      </section>
    </div>
  )
}
