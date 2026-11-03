import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { request } from '../api/request'
import { toSubject, type Subject } from './types'

/** Every subject, alphabetically. They change rarely, so they are kept for a few minutes. */
export function useSubjects() {
  return useQuery({
    queryKey: ['subjects'],
    queryFn: async (): Promise<Subject[]> => {
      const list = (await request(api.GET('/api/categories'))) ?? []
      return list.map(toSubject).filter((s): s is Subject => s !== null)
    },
    staleTime: 5 * 60_000,
  })
}

export interface SubjectInput {
  name: string
  description?: string
  emoji?: string
}

function multipart(file: File) {
  const data = new FormData()
  data.append('file', file)
  return data
}

/** What an admin can do to subjects. Each action refreshes the list everyone sees. */
export function useSubjectAdmin() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['subjects'] })

  const uploadImage = useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) =>
      request(
        api.POST('/api/admin/categories/{id}/image', {
          params: { path: { id } },
          // The generated type calls the file a string; the serializer sends it as a multipart file.
          body: { file: file as unknown as string },
          bodySerializer: () => multipart(file),
        }),
      ),
    onSuccess: refresh,
  })

  const removeImage = useMutation({
    mutationFn: (id: number) => request(api.DELETE('/api/admin/categories/{id}/image', { params: { path: { id } } })),
    onSuccess: refresh,
  })

  /** Creates the subject and, when a file is given, its image. A failed upload leaves the subject, with its emoji. */
  const create = useMutation({
    mutationFn: async ({ input, file }: { input: SubjectInput; file?: File }) => {
      const created = await request(api.POST('/api/admin/categories', { body: input }))
      if (created?.id != null && file) await uploadImage.mutateAsync({ id: created.id, file })
      return created
    },
    onSettled: refresh,
  })

  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: SubjectInput }) => request(api.PUT('/api/admin/categories/{id}', { params: { path: { id } }, body: input })),
    onSuccess: refresh,
  })

  const remove = useMutation({
    mutationFn: (id: number) => request(api.DELETE('/api/admin/categories/{id}', { params: { path: { id } } })),
    onSuccess: refresh,
  })

  return { create, update, remove, uploadImage, removeImage }
}
