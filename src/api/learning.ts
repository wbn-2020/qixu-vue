import { apiRequest } from '@/api/client'
import type { LearningAiResponse, LearningSession, LearningTopic } from '@/types/growth'

export function listLearningTopics(signal?: AbortSignal) {
  return apiRequest<LearningTopic[]>('/learning/topics', { method: 'GET', signal })
}

export function createLearningTopic(input: {
  name: string
  description?: string
  targetDate?: string
  status?: string
  mastery?: number
}) {
  return apiRequest<LearningTopic>('/learning/topics', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listLearningSessions(topicId?: string, signal?: AbortSignal) {
  return apiRequest<LearningSession[]>('/learning/sessions', {
    method: 'GET',
    query: { topicId },
    signal,
  })
}

export function createLearningSession(input: {
  topicId: string
  durationMinutes: number
  sessionType: string
  notes?: string
  startedAt?: string
  endedAt?: string
}) {
  return apiRequest<LearningSession>('/learning/sessions', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function generateLearningAi(
  topicId: string,
  input: { mode: 'ADVICE' | 'QUESTION'; sessionId?: string; goal?: string },
) {
  return apiRequest<LearningAiResponse>(`/learning/topics/${topicId}/ai/generate`, {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
