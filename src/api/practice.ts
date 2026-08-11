import { apiRequest } from '@/api/client'
import type { PracticeAttempt, PracticeQuestion } from '@/types/growth'

export function listPracticeQuestions(topicId?: string, signal?: AbortSignal) {
  return apiRequest<PracticeQuestion[]>('/practice/questions', {
    method: 'GET',
    query: { topicId },
    signal,
  })
}

export function createPracticeQuestion(input: {
  topicId?: string
  sourceResourceId?: string
  questionType: string
  prompt: string
  answer?: string
  explanation?: string
  difficulty: string
}) {
  return apiRequest<PracticeQuestion>('/practice/questions', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listPracticeAttempts(questionId?: string, signal?: AbortSignal) {
  return apiRequest<PracticeAttempt[]>('/practice/attempts', {
    method: 'GET',
    query: { questionId },
    signal,
  })
}

export function createPracticeAttempt(input: {
  questionId: string
  answerText?: string
  correct?: boolean
  score?: number
  notes?: string
}) {
  return apiRequest<PracticeAttempt>('/practice/attempts', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
