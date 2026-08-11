import { apiRequest } from '@/api/client'
import type { FilePage, FileRecord, ListFilesParams } from '@/types/files'

export function listFiles(params: ListFilesParams = {}, signal?: AbortSignal) {
  return apiRequest<{ items: FileRecord[]; nextCursor?: string }>('/files', {
    method: 'GET',
    query: { ...params },
    signal,
  }).then((page): FilePage => ({
    files: page.items,
    nextCursor: page.nextCursor,
  }))
}

export function uploadFile(file: File, usage = 'ATTACHMENT') {
  const body = new FormData()
  body.append('file', file)
  return apiRequest<FileRecord>('/files', {
    method: 'POST',
    body,
    query: { usage },
    idempotent: true,
  })
}
