import { useState } from 'react'
import { describeError } from '../api/errors'
import { formatFull } from '../chat/format'
import { Pager } from './Pager'
import { SanctionControls } from './SanctionControls'
import type { Report, ReportStatus } from './types'
import { useDismissReport, useReports, useResolveReport } from './useStaff'

const STATUSES: { id: ReportStatus; label: string }[] = [
  { id: 'OPEN', label: 'Open' },
  { id: 'RESOLVED', label: 'Resolved' },
  { id: 'DISMISSED', label: 'Dismissed' },
]

function ReportCard({ report }: { report: Report }) {
  const resolve = useResolveReport()
  const dismiss = useDismissReport()
  const [deleteMessage, setDeleteMessage] = useState(false)
  const open = report.status === 'OPEN'
  const busy = resolve.isPending || dismiss.isPending
  const error = resolve.error ?? dismiss.error
  const { message } = report

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-edge bg-white/5 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-ink-soft">
        <span>
          Reported by <strong className="font-medium text-ink">{report.reporter.username}</strong> · {formatFull(report.createdAt)}
        </span>
        {report.reportsOnMessage > 1 && <span className="rounded-full bg-danger/15 px-2 py-0.5 text-danger">{report.reportsOnMessage} reports on this message</span>}
      </div>

      <p className="text-sm">
        <span className="text-ink-soft">Reason: </span>
        {report.reason || 'No reason given'}
      </p>

      <blockquote className="rounded-xl border-l-2 border-brand bg-black/15 px-3 py-2 text-sm">
        <p className="mb-1 text-xs text-ink-soft">
          {message.sender.username} · {message.kind === 'DIRECT' ? 'private message' : 'chat message'} · {formatFull(message.createdAt)}
          {message.deleted && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5">deleted</span>}
        </p>
        <p className="break-words whitespace-pre-wrap">{message.content}</p>
      </blockquote>

      {open ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {!message.deleted && (
              <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                <input type="checkbox" checked={deleteMessage} onChange={(e) => setDeleteMessage(e.target.checked)} />
                Also delete the message
              </label>
            )}
            <span className="flex-1" />
            <button
              type="button"
              disabled={busy}
              onClick={() => resolve.mutate({ reportId: report.id, deleteMessage: deleteMessage && !message.deleted })}
              className="rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-brand-ink transition hover:brightness-110 disabled:opacity-60"
            >
              Resolve
            </button>
            <button type="button" disabled={busy} onClick={() => dismiss.mutate(report.id)} className="rounded-full border border-edge px-4 py-1.5 text-xs transition hover:bg-white/10 disabled:opacity-60">
              Dismiss
            </button>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-soft">The person who wrote it</p>
            <SanctionControls userId={message.sender.id} username={message.sender.username} />
          </div>
        </div>
      ) : (
        <p className="text-xs text-ink-soft">
          {report.status === 'RESOLVED' ? 'Resolved' : 'Dismissed'}
          {report.handledBy && ` by ${report.handledBy.username}`}
          {report.handledAt && ` on ${formatFull(report.handledAt)}`}
        </p>
      )}

      {error != null && (
        <p role="alert" className="text-xs text-danger">
          {describeError(error)}
        </p>
      )}
    </li>
  )
}

/** The queue of reported messages. Open ones can be resolved or dismissed, and their author sanctioned on the spot. */
export function ReportsTab() {
  const [status, setStatus] = useState<ReportStatus>('OPEN')
  const [page, setPage] = useState(0)
  const reports = useReports(status, page)

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Show reports" className="flex gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={status === s.id}
            onClick={() => {
              setStatus(s.id)
              setPage(0)
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm transition ${status === s.id ? 'bg-brand/25 font-medium text-ink' : 'border border-edge text-ink-soft hover:bg-white/10 hover:text-ink'}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {reports.isPending && (
        <p role="status" className="text-sm text-ink-soft">
          Loading…
        </p>
      )}
      {reports.isError && (
        <p role="alert" className="text-sm text-danger">
          {describeError(reports.error)}
        </p>
      )}
      {reports.data && reports.data.items.length === 0 && <p className="text-sm text-ink-soft">{status === 'OPEN' ? 'Nothing is waiting. All reports are handled.' : 'No reports here.'}</p>}
      {reports.data && reports.data.items.length > 0 && (
        <>
          <p className="text-xs text-ink-soft">
            {reports.data.total} {reports.data.total === 1 ? 'report' : 'reports'}
          </p>
          <ul aria-label="Reports" className="flex flex-col gap-3">
            {reports.data.items.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </ul>
          <Pager page={reports.data} onPage={setPage} />
        </>
      )}
    </div>
  )
}
