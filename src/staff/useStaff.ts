import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { toAdminOverview, toBan, toModOverview, toMute, toPaged, toReport, toStaffUser, type ReportStatus, type Role } from './types'

/** Everything the consoles show is under this key, so one invalidation refreshes them all after an action. */
const STAFF = 'staff'
const PAGE_SIZE = 15

export interface UserFilters {
  q: string
  role?: Role
  banned?: boolean
  reported?: boolean
  sort: 'USERNAME' | 'REGISTERED' | 'REPORTS'
}

export function useReports(status: ReportStatus, page: number) {
  return useQuery({
    queryKey: [STAFF, 'reports', status, page],
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    queryFn: () => request(api.GET('/api/moderation/reports', { params: { query: { status, page, size: PAGE_SIZE } } })),
    select: (raw) => toPaged(raw, toReport),
  })
}

export function useStaffUsers(filters: UserFilters, page: number) {
  return useQuery({
    queryKey: [STAFF, 'users', filters, page],
    placeholderData: keepPreviousData,
    queryFn: () =>
      request(
        api.GET('/api/moderation/users', {
          params: { query: { q: filters.q || undefined, role: filters.role, banned: filters.banned, reported: filters.reported, sort: filters.sort, page, size: PAGE_SIZE } },
        }),
      ),
    select: (raw) => toPaged(raw, toStaffUser),
  })
}

export function useMutes(activeOnly: boolean, page: number) {
  return useQuery({
    queryKey: [STAFF, 'mutes', activeOnly, page],
    placeholderData: keepPreviousData,
    queryFn: () => request(api.GET('/api/moderation/mutes', { params: { query: { activeOnly, page, size: PAGE_SIZE } } })),
    select: (raw) => toPaged(raw, toMute),
  })
}

export function useBans(activeOnly: boolean, page: number) {
  return useQuery({
    queryKey: [STAFF, 'bans', activeOnly, page],
    placeholderData: keepPreviousData,
    queryFn: () => request(api.GET('/api/moderation/bans', { params: { query: { activeOnly, page, size: PAGE_SIZE } } })),
    select: (raw) => toPaged(raw, toBan),
  })
}

/** The report backlog and sanctions. Also behind the badge on the header's Moderation link, so it is polled gently. */
export function useModOverview(enabled = true) {
  return useQuery({
    queryKey: [STAFF, 'overview'],
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: () => request(api.GET('/api/moderation/stats')),
    select: toModOverview,
  })
}

export function useAdminOverview(enabled: boolean) {
  return useQuery({
    queryKey: [STAFF, 'admin-overview'],
    enabled,
    staleTime: 60_000,
    queryFn: () => request(api.GET('/api/admin/stats')),
    select: toAdminOverview,
  })
}

function useAfterAction() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: [STAFF] })
}

export function useResolveReport() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: ({ reportId, deleteMessage }: { reportId: number; deleteMessage: boolean }) =>
      request(api.POST('/api/moderation/reports/{reportId}/resolve', { params: { path: { reportId } }, body: { deleteMessage } })),
    onSuccess: refresh,
  })
}

export function useDismissReport() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: (reportId: number) => request(api.POST('/api/moderation/reports/{reportId}/dismiss', { params: { path: { reportId } } })),
    onSuccess: refresh,
  })
}

export function useMute() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: ({ userId, durationMinutes, reason }: { userId: number; durationMinutes: number; reason?: string }) =>
      request(api.POST('/api/moderation/users/{userId}/mutes', { params: { path: { userId } }, body: { durationMinutes, reason: reason || undefined } })),
    onSuccess: refresh,
  })
}

export function useLiftMute() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: (userId: number) => request(api.DELETE('/api/moderation/users/{userId}/mutes', { params: { path: { userId } } })),
    onSuccess: refresh,
  })
}

export function useBan() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: number; reason?: string }) =>
      request(api.POST('/api/moderation/users/{userId}/ban', { params: { path: { userId } }, body: { reason: reason || undefined } })),
    onSuccess: refresh,
  })
}

export function useUnban() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: (userId: number) => request(api.DELETE('/api/moderation/users/{userId}/ban', { params: { path: { userId } } })),
    onSuccess: refresh,
  })
}

export function useChangeRole() {
  const refresh = useAfterAction()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: Role }) =>
      request(api.PATCH('/api/admin/users/{userId}/role', { params: { path: { userId } }, body: { role } })),
    onSuccess: refresh,
  })
}
