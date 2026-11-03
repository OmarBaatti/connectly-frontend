import type { Paged } from './types'

/** Previous and next for a list that arrives a page at a time. Renders nothing when there is only one page. */
export function Pager({ page, onPage }: { page: Paged<unknown>; onPage: (n: number) => void }) {
  if (page.totalPages <= 1) return null
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-3 pt-2 text-xs text-ink-soft">
      <button type="button" disabled={page.page <= 0} onClick={() => onPage(page.page - 1)} className="rounded-full border border-edge px-3 py-1 transition hover:bg-white/10 disabled:opacity-40">
        Previous
      </button>
      <span>
        Page {page.page + 1} of {page.totalPages}
      </span>
      <button type="button" disabled={page.page + 1 >= page.totalPages} onClick={() => onPage(page.page + 1)} className="rounded-full border border-edge px-3 py-1 transition hover:bg-white/10 disabled:opacity-40">
        Next
      </button>
    </nav>
  )
}
