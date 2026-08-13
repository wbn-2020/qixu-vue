import { apiRequest } from '@/api/client'
import type {
  CreateInsightSourceRequest,
  InsightItem,
  InsightItemQuery,
  InsightSource,
  InsightSyncRun,
  UpdateInsightSourceRequest,
} from '@/types/insights'

export function listInsightSources(signal?: AbortSignal) {
  return apiRequest<InsightSource[]>('/insights/sources', {
    method: 'GET',
    signal,
  })
}

export function createInsightSource(input: CreateInsightSourceRequest) {
  return apiRequest<InsightSource>('/insights/sources', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function updateInsightSource(id: string, input: UpdateInsightSourceRequest) {
  return apiRequest<InsightSource>(`/insights/sources/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function activateInsightSource(id: string, expectedVersion: number) {
  return apiRequest<InsightSource>(`/insights/sources/${id}/activate`, {
    method: 'POST',
    query: { expectedVersion },
  })
}

export function pauseInsightSource(id: string, expectedVersion: number) {
  return apiRequest<InsightSource>(`/insights/sources/${id}/pause`, {
    method: 'POST',
    query: { expectedVersion },
  })
}

export function syncInsightSource(id: string) {
  return apiRequest<InsightSyncRun>(`/insights/sources/${id}/sync`, {
    method: 'POST',
    idempotent: true,
  })
}

export function listInsightSyncRuns(sourceId: string, signal?: AbortSignal) {
  return apiRequest<InsightSyncRun[]>(`/insights/sources/${sourceId}/runs`, {
    method: 'GET',
    query: { limit: 30 },
    signal,
  })
}

export async function listInsightItems(query: InsightItemQuery = {}, signal?: AbortSignal) {
  const payload = await apiRequest<InsightItem[] | { items: InsightItem[] }>('/insights/items', {
    method: 'GET',
    query: {
      sourceId: query.sourceId,
      limit: query.limit ?? 50,
    },
    signal,
  })
  return Array.isArray(payload) ? payload : payload.items
}
