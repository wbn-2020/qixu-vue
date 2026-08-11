import { apiRequest } from '@/api/client'
import type { TodayDashboard } from '@/types/dashboard'

export function getTodayDashboard(date?: string, signal?: AbortSignal) {
  return apiRequest<TodayDashboard>('/dashboard/today', {
    method: 'GET',
    query: { date },
    signal,
  })
}
