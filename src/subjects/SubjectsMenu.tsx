import { useEffect, useRef, useState } from 'react'
import { useZoneStore } from '../zones/zoneStore'
import { SubjectIcon } from './SubjectIcon'
import { useSubjects } from './useSubjects'

/**
 * A round button at the top right. It opens a column of circles under it, one per subject, each with its icon and its
 * name; choosing one opens that subject's chat. Like a radial menu, but laid out in a straight line.
 */
export function SubjectsMenu() {
  const [open, setOpen] = useState(false)
  const subjects = useSubjects()
  const selection = useZoneStore((s) => s.selection)
  const select = useZoneStore((s) => s.select)
  const root = useRef<HTMLDivElement>(null)
  const current = selection.level === 'subject' ? selection.subject : null

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const failed = subjects.isError && !subjects.data

  return (
    <div ref={root} className="pointer-events-none absolute top-3 right-3 z-20 flex max-h-[calc(100%-1.5rem)] flex-col items-end gap-2">
      <button
        type="button"
        aria-label="Subjects"
        aria-expanded={open}
        aria-controls="subjects-list"
        title={failed ? 'Subjects could not be loaded. Click to try again.' : 'Subjects'}
        onClick={() => (failed ? void subjects.refetch() : setOpen((value) => !value))}
        className={`glass-strong pointer-events-auto grid size-12 shrink-0 place-items-center rounded-full transition hover:scale-105 ${
          current || open ? 'border-brand ring-2 ring-brand/60' : ''
        } ${failed ? 'opacity-60' : ''}`}
      >
        {current ? (
          <SubjectIcon subject={current} size={34} />
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="6" cy="6" r="2.2" />
            <circle cx="12" cy="6" r="2.2" />
            <circle cx="18" cy="6" r="2.2" />
            <circle cx="6" cy="12" r="2.2" />
            <circle cx="12" cy="12" r="2.2" />
            <circle cx="18" cy="12" r="2.2" />
            <circle cx="6" cy="18" r="2.2" />
            <circle cx="12" cy="18" r="2.2" />
            <circle cx="18" cy="18" r="2.2" />
          </svg>
        )}
      </button>

      {open && subjects.data && (
        <ul id="subjects-list" aria-label="Subjects" className="pointer-events-auto flex flex-col items-end gap-1.5 overflow-y-auto p-1 [scrollbar-width:none]">
          {subjects.data.map((subject, index) => {
            const active = current?.id === subject.id
            return (
              <li key={subject.id} className="subject-in" style={{ animationDelay: `${index * 35}ms` }}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    select({ level: 'subject', subject: { id: subject.id, name: subject.name, roomId: subject.roomId, emoji: subject.emoji, imageUrl: subject.imageUrl } })
                    setOpen(false)
                  }}
                  className="group flex items-center gap-2"
                >
                  <span className="glass-strong rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap">{subject.name}</span>
                  <span className={`glass-strong grid size-11 place-items-center rounded-full transition group-hover:scale-105 ${active ? 'border-brand ring-2 ring-brand/70' : ''}`}>
                    <SubjectIcon subject={subject} size={32} />
                  </span>
                </button>
              </li>
            )
          })}
          {subjects.data.length === 0 && <li className="glass-strong rounded-full px-3 py-1 text-xs text-ink-soft">No subjects yet</li>}
        </ul>
      )}
    </div>
  )
}
