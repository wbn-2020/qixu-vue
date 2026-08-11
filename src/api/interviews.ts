import { apiRequest } from '@/api/client'
import type { InterviewSession, InterviewStyle } from '@/types/growth'

export function listInterviewSessions(signal?: AbortSignal) {
  return apiRequest<InterviewSession[]>('/interviews', { method: 'GET', signal })
}

export function createInterviewSession(input: { targetId?: string; style: InterviewStyle }) {
  return apiRequest<InterviewSession>('/interviews', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function startInterviewSession(session: InterviewSession) {
  return apiRequest<InterviewSession>(`/interviews/${session.id}/start`, {
    method: 'POST',
    query: { expectedVersion: session.version },
    idempotent: true,
  })
}

export function completeInterviewSession(
  session: InterviewSession,
  input: { overallScore?: number; transcriptJson?: string; feedback?: string },
) {
  return apiRequest<InterviewSession>(`/interviews/${session.id}/complete`, {
    method: 'POST',
    body: { expectedVersion: session.version, ...input },
    idempotent: true,
  })
}
