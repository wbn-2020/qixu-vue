import { apiRequest } from '@/api/client'
import type { ActiveFocusSession } from '@/types/dashboard'

export type FocusMode = ActiveFocusSession['mode']

export function startFocusSession(
  taskId: string | undefined,
  targetSeconds: number,
  mode: FocusMode = 'FOCUS',
) {
  return apiRequest<ActiveFocusSession>('/focus-sessions/start', {
    method: 'POST',
    body: {
      taskId,
      mode,
      targetSeconds,
    },
    idempotent: true,
  })
}

export function transitionFocusSession(
  sessionId: string,
  action: 'pause' | 'resume' | 'complete' | 'cancel',
  expectedVersion: number,
) {
  return apiRequest<ActiveFocusSession>(`/focus-sessions/${sessionId}/${action}`, {
    method: 'POST',
    body: { expectedVersion },
    idempotent: true,
  })
}
