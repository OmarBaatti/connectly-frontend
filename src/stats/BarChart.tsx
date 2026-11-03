import { compact, type DailyPoint } from './types'

const WIDTH = 320
const HEIGHT = 110
const GAP = 2

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' })

/**
 * Messages per day as bars. The bars carry the numbers in their tooltips and the figure has a one-line text
 * summary, so nothing depends on seeing the colours.
 */
export function BarChart({ points, label, unit = 'message', writers = true }: { points: DailyPoint[]; label: string; unit?: string; writers?: boolean }) {
  if (points.length === 0) return null
  const max = Math.max(1, ...points.map((p) => p.messages))
  const barWidth = (WIDTH - GAP * (points.length - 1)) / points.length
  const first = points[0]
  const last = points[points.length - 1]
  const total = points.reduce((sum, p) => sum + p.messages, 0)

  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${label}: ${total} ${unit}s from ${dayLabel(first.date)} to ${dayLabel(last.date)}`} preserveAspectRatio="none" className="h-28 w-full overflow-visible">
        <line x1="0" x2={WIDTH} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} stroke="var(--glass-edge)" />
        {points.map((p, i) => {
          const h = p.messages === 0 ? 1.5 : Math.max(3, (p.messages / max) * (HEIGHT - 6))
          return (
            <rect
              key={p.date}
              x={i * (barWidth + GAP)}
              y={HEIGHT - h}
              width={barWidth}
              height={h}
              rx={Math.min(2, barWidth / 2)}
              fill={p.messages === 0 ? 'var(--glass-edge)' : 'var(--accent)'}
            >
              <title>{`${dayLabel(p.date)}: ${p.messages} ${p.messages === 1 ? unit : `${unit}s`}${writers ? `, ${p.authors} ${p.authors === 1 ? 'writer' : 'writers'}` : ''}`}</title>
            </rect>
          )
        })}
      </svg>
      <figcaption className="flex justify-between text-[11px] text-ink-soft">
        <span>{dayLabel(first.date)}</span>
        <span>most in a day: {compact(max === 1 && total === 0 ? 0 : max)}</span>
        <span>{dayLabel(last.date)}</span>
      </figcaption>
    </figure>
  )
}
