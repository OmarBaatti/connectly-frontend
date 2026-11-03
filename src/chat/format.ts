const time = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' })
const full = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export const formatTime = (iso: string) => time.format(new Date(iso))
export const formatFull = (iso: string) => full.format(new Date(iso))

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** A key that is equal for two messages written on the same (local) day. */
export const dayKey = (iso: string) => startOfDay(new Date(iso))

/** "Today", "Yesterday", or the date, for the divider between days. */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const days = Math.round((startOfDay(now) - dayKey(iso)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return day.format(new Date(iso))
}

/** Server messages quote times in UTC ("muted until 2026-11-03T12:00:00Z"); show them in the reader's time. */
export function localizeTimes(text: string): string {
  return text.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, (iso) => formatFull(iso))
}
