/** Hands a JSON document to the browser as a file download. */
export function downloadJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** `connectly-data-2026-11-03.json` */
export const exportFilename = (now: Date = new Date()) => `connectly-data-${now.toISOString().slice(0, 10)}.json`
