import { describeError } from '../../api/errors'
import { FormMessage } from '../../components/Button'
import { MAX_INTERESTS, toggled, useMyInterests, useSaveInterests } from '../../interests/useInterests'
import { SubjectIcon } from '../../subjects/SubjectIcon'
import { useSubjects } from '../../subjects/useSubjects'

/** Pick the subjects you care about. They show on your profile and let others find you by interest. Saved as you click. */
export function InterestsTab() {
  const subjects = useSubjects()
  const mine = useMyInterests()
  const save = useSaveInterests()

  if (subjects.isPending || mine.isPending) {
    return (
      <p role="status" className="text-sm text-ink-soft">
        Loading…
      </p>
    )
  }
  if (subjects.isError || mine.isError) return <FormMessage error={describeError(subjects.error ?? mine.error)} />

  const chosen = mine.data
  const full = chosen.length >= MAX_INTERESTS

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <p className="text-sm text-ink-soft">
        Choose up to {MAX_INTERESTS} subjects you are interested in. They appear on your profile, and people can find you by them in the people list.
      </p>
      <p aria-live="polite" className="text-sm font-medium">
        {chosen.length} of {MAX_INTERESTS} chosen
      </p>
      <ul aria-label="Subjects" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {subjects.data.map((subject) => {
          const on = chosen.includes(subject.id)
          return (
            <li key={subject.id}>
              <button
                type="button"
                aria-pressed={on}
                disabled={!on && full}
                onClick={() => save.mutate(toggled(chosen, subject.id))}
                className={`flex w-full items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  on ? 'border-brand bg-brand/15 font-medium' : 'border-line hover:bg-hover'
                }`}
              >
                <SubjectIcon subject={subject} size={28} />
                <span className="min-w-0 flex-1 truncate">{subject.name}</span>
                {on && (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="text-brand">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {full && <p className="text-xs text-ink-soft">That is the most. Remove one to pick another.</p>}
      <FormMessage error={save.isError ? describeError(save.error) : null} />
    </div>
  )
}
