import { apiRequest } from '@/api/client'
import type { WorkspaceSettings } from '@/types/settings'

export function getWorkspaceSettings(signal?: AbortSignal) {
  return apiRequest<WorkspaceSettings>('/workspace', {
    method: 'GET',
    signal,
  })
}
