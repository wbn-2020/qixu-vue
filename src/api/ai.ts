import { apiRequest } from '@/api/client'
import type {
  AiSettings,
  AiSettingsUpdateRequest,
  AiUsageOverview,
  AiUsageStatus,
} from '@/types/ai'

export function getAiSettings(signal?: AbortSignal) {
  return apiRequest<AiSettings>('/ai/settings', {
    method: 'GET',
    signal,
  })
}

export function updateAiSettings(input: AiSettingsUpdateRequest) {
  return apiRequest<AiSettings>('/ai/settings', {
    method: 'PUT',
    body: input,
  })
}

export function getAiUsage(
  params: { status?: AiUsageStatus; limit?: number } = {},
  signal?: AbortSignal,
) {
  return apiRequest<AiUsageOverview>('/ai/usage', {
    method: 'GET',
    query: {
      status: params.status,
      limit: params.limit ?? 50,
    },
    signal,
  })
}
