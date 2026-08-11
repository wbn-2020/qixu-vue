import { apiRequest } from '@/api/client'
import type { LifeItem, LifeLog } from '@/types/growth'

export function listLifeItems(signal?: AbortSignal) {
  return apiRequest<LifeItem[]>('/life/items', { method: 'GET', signal })
}

export function createLifeItem(input: {
  itemType: string
  title: string
  dueAt?: string
  recurrenceRule?: string
  notes?: string
}) {
  return apiRequest<LifeItem>('/life/items', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listLifeLogs(itemId?: string, signal?: AbortSignal) {
  return apiRequest<LifeLog[]>('/life/logs', {
    method: 'GET',
    query: { itemId },
    signal,
  })
}

export function createLifeLog(input: {
  itemId: string
  logDate?: string
  value?: number
  completed?: boolean
  note?: string
}) {
  return apiRequest<LifeLog>('/life/logs', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
