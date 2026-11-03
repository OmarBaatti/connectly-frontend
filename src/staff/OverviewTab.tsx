import { describeError } from '../api/errors'
import { useSession } from '../auth/session'
import { formatFull } from '../chat/format'
import { Tile } from '../components/Tile'
import { BarChart } from '../stats/BarChart'
import { compact } from '../stats/types'
import type { Day } from './types'
import { useAdminOverview, useModOverview } from './useStaff'

/** A day count as the points the chart draws. The chart's writers column is unused here. */
const asPoints = (days: Day[]) => days.map((d) => ({ date: d.date, messages: d.count, authors: 0 }))

function List({ title, rows, unit }: { title: string; rows: { id: number; username: string; value: number }[]; unit: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-ink-soft">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Nobody yet.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((row) => (
            <li key={row.id} className="flex justify-between rounded-xl bg-hover/60 px-3 py-2 text-sm">
              <span>{row.username}</span>
              <span className="tabular-nums text-ink-soft">
                {row.value} {unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function AdminPart() {
  const overview = useAdminOverview(true)
  if (overview.isPending) return <p role="status" className="text-sm text-ink-soft">Loading the platform numbers…</p>
  if (overview.isError) return <p role="alert" className="text-sm text-danger">{describeError(overview.error)}</p>
  const o = overview.data
  return (
    <section aria-label="Platform" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Platform</h2>
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Tile label="People" value={compact(o.totalUsers)} hint={`${o.newUsersLast7Days} new this week`} />
        <Tile label="Banned" value={compact(o.bannedUsers)} />
        <Tile label="Messages, 24 hours" value={compact(o.messagesLast24Hours)} hint={`${compact(o.messagesLast7Days)} this week`} />
        <Tile label="Chat messages" value={compact(o.roomMessages)} hint={`${compact(o.directMessages)} private`} />
        <Tile label="Reactions" value={compact(o.reactions)} />
        <Tile label="Friendships" value={compact(o.friendships)} />
        <Tile label="Conversations" value={compact(o.conversations)} />
        <Tile label="Chats with messages" value={`${o.roomsWithMessages} / ${o.rooms}`} />
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-ink-soft">New people per day</h3>
          <BarChart points={asPoints(o.newUsersPerDay)} label="New people per day" unit="person" writers={false} />
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-ink-soft">Messages per day</h3>
          <BarChart points={asPoints(o.messagesPerDay)} label="Messages per day" writers={false} />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label="People by role" className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-ink-soft">People by role</h3>
          {Object.entries(o.usersByRole).map(([role, count]) => (
            <p key={role} className="flex justify-between rounded-xl bg-hover/60 px-3 py-2 text-sm">
              <span className="capitalize">{role.toLowerCase()}</span>
              <span className="tabular-nums text-ink-soft">{count}</span>
            </p>
          ))}
        </section>
        <section aria-label="Location sharing" className="flex flex-col gap-1">
          <h3 className="text-sm font-medium text-ink-soft">How people share their location</h3>
          {Object.entries(o.usersByLocationMode).map(([mode, count]) => (
            <p key={mode} className="flex justify-between rounded-xl bg-hover/60 px-3 py-2 text-sm">
              <span className="capitalize">{mode.toLowerCase().replace('_', ' ')}</span>
              <span className="tabular-nums text-ink-soft">{count}</span>
            </p>
          ))}
        </section>
      </div>
    </section>
  )
}

/** The moderation backlog and who is doing the work; admins get the platform totals below. */
export function OverviewTab() {
  const isAdmin = useSession((s) => s.user?.role === 'ADMIN')
  const overview = useModOverview()
  if (overview.isPending) return <p role="status" className="text-sm text-ink-soft">Loading…</p>
  if (overview.isError) return <p role="alert" className="text-sm text-danger">{describeError(overview.error)}</p>
  const o = overview.data

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Moderation" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Moderation</h2>
        <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Open reports" value={String(o.openReports)} hint={o.oldestOpenReportAt ? `oldest ${formatFull(o.oldestOpenReportAt)}` : 'none waiting'} />
          <Tile label="Reports, 7 days" value={`${o.reportsOpenedLast7Days} in`} hint={`${o.reportsClosedLast7Days} closed`} />
          <Tile label="Average time to close" value={o.averageResolutionHours === undefined ? '—' : `${o.averageResolutionHours.toFixed(1)} h`} hint="last 30 days" />
          <Tile label="Active mutes" value={String(o.activeMutes)} hint={`${o.mutesLast7Days} this week`} />
          <Tile label="Active bans" value={String(o.activeBans)} hint={`${o.bansLast7Days} this week`} />
        </dl>
        <div className="grid gap-4 md:grid-cols-2">
          <List title="Most reported people" rows={o.mostReportedUsers.map((u) => ({ id: u.id, username: u.username, value: u.openReports }))} unit="open" />
          <List title="Reports closed, 30 days" rows={o.workloadLast30Days.map((u) => ({ id: u.id, username: u.username, value: u.reportsClosed }))} unit="closed" />
        </div>
      </section>
      {isAdmin && <AdminPart />}
    </div>
  )
}
