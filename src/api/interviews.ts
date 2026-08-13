import { apiRequest } from '@/api/client'
import type {
  InterviewAiAnswerResponse,
  InterviewAiStartResponse,
  InterviewSession,
  InterviewStyle,
} from '@/types/growth'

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

export function startAiInterviewSession(session: InterviewSession, context?: string) {
  return apiRequest<InterviewAiStartResponse>(`/interviews/${session.id}/ai/start`, {
    method: 'POST',
    body: { expectedVersion: session.version, context: context?.trim() || undefined },
    idempotent: true,
  })
}

export function answerAiInterview(
  session: InterviewSession,
  input: { answer: string; context?: string },
) {
  return apiRequest<InterviewAiAnswerResponse>(`/interviews/${session.id}/ai/answer`, {
    method: 'POST',
    body: {
      expectedVersion: session.version,
      answer: input.answer,
      context: input.context?.trim() || undefined,
    },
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
