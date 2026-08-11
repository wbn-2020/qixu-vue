import { apiRequest } from '@/api/client'
import type {
  CreatePlannerEventInput,
  ListPlannerEventsParams,
  PlannerEvent,
  PlannerRange,
} from '@/types/planner'

export function listPlannerEvents(params: ListPlannerEventsParams, signal?: AbortSignal) {
  return apiRequest<PlannerEvent[]>('/calendar/events', {
    method: 'GET',
    query: {
      from: `${params.from}T00:00:00+08:00`,
      to: `${params.to}T23:59:59+08:00`,
    },
    signal,
  }).then((events): PlannerRange => ({ events }))
}

export function createPlannerEvent(input: CreatePlannerEventInput) {
  return apiRequest<PlannerEvent>('/calendar/events', {
    method: 'POST',
    body: { ...input, timezone: 'Asia/Shanghai' },
    idempotent: true,
  })
}
