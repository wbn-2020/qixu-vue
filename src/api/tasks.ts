import { apiRequest } from '@/api/client'
import type { TodayTask, TaskStatus } from '@/types/dashboard'

export interface TransitionTaskInput {
  toStatus: TaskStatus
  expectedVersion: number
  occurredAt?: string
}

export function transitionTask(taskId: string, input: TransitionTaskInput) {
  return apiRequest<TodayTask>(`/tasks/${taskId}/transition`, {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function setFocusTask(taskId: string, expectedVersion: number) {
  return apiRequest<TodayTask>(`/tasks/${taskId}/focus`, {
    method: 'POST',
    query: { expectedVersion },
    idempotent: true,
  })
}
