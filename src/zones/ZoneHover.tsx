import { useZoneStore } from './zoneStore'

/** The name of the country or region under the pointer. */
export function ZoneHover() {
  const hover = useZoneStore((s) => s.hover)
  if (!hover) return null
  return (
    <div
      role="status"
      className="glass pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-full px-4 py-1.5 text-sm"
    >
      {hover}
    </div>
  )
}
