import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'

/** The most subjects a person can pick; the server enforces the same number. */
export const MAX_INTERESTS = 10

const KEY = ['my-interests'] as const

/** The ids of the subjects the signed-in user is interested in. */
export function useMyInterests() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => request(api.GET('/api/users/me/interests')),
    select: (list) => (list ?? []).map((i) => i.id ?? 0),
  })
}

/** Replaces the user's interests with exactly these subjects; the list shown follows at once and is put back if the server refuses. */
export function useSaveInterests() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (categoryIds: number[]) => request(api.PUT('/api/users/me/interests', { body: { categoryIds } })),
    onMutate: async (categoryIds) => {
      await queryClient.cancelQueries({ queryKey: KEY })
      const before = queryClient.getQueryData(KEY)
      queryClient.setQueryData(KEY, categoryIds.map((id) => ({ id })))
      return { before }
    },
    onError: (_error, _ids, context) => queryClient.setQueryData(KEY, context?.before),
    onSuccess: (saved) => {
      queryClient.setQueryData(KEY, saved)
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
      void queryClient.invalidateQueries({ queryKey: ['people'] })
    },
  })
}

/** The new list after clicking a subject: added if missing, removed if present. */
export function toggled(current: number[], id: number): number[] {
  return current.includes(id) ? current.filter((i) => i !== id) : [...current, id]
}
