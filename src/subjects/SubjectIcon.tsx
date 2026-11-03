import { useState } from 'react'
import type { Subject } from './types'

/**
 * A subject's icon in a circle: the uploaded image if there is one, else the default emoji, else the first letter on
 * the brand colour. A picture that fails to load falls back the same way.
 */
export function SubjectIcon({ subject, size = 44 }: { subject: Pick<Subject, 'name' | 'emoji' | 'imageUrl'>; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null)
  const style = { width: size, height: size, fontSize: size * 0.5 }
  const showImage = subject.imageUrl && broken !== subject.imageUrl

  if (showImage) {
    return (
      <img
        src={subject.imageUrl}
        alt=""
        style={style}
        className="shrink-0 rounded-full object-cover"
        onError={() => setBroken(subject.imageUrl ?? null)}
      />
    )
  }
  if (subject.emoji) {
    return (
      <span aria-hidden style={style} className="grid shrink-0 place-items-center rounded-full bg-white/10 leading-none">
        {subject.emoji}
      </span>
    )
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size * 0.42 }}
      className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-accent-strong font-semibold text-brand-ink"
    >
      {subject.name.charAt(0).toUpperCase() || '?'}
    </span>
  )
}
