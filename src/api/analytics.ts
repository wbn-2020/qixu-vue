import { apiRequest } from '@/api/client'
import type { AnalyticsSummary } from '@/types/analytics'

export function getAnalyticsSummary(range: 7 | 30 | 90, signal?: AbortSignal) {
  return apiRequest<AnalyticsSummary>('/dashboard/analytics', {
    method: 'GET',
    query: { range },
    signal,
  })
}
