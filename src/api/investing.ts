import { apiRequest } from '@/api/client'
import type { InvestmentReview, InvestmentWatch } from '@/types/growth'

export function listInvestmentWatches(signal?: AbortSignal) {
  return apiRequest<InvestmentWatch[]>('/investing/watches', { method: 'GET', signal })
}

export function createInvestmentWatch(input: {
  symbol?: string
  name: string
  market?: string
  thesis?: string
  riskNotes?: string
  nextReviewDate?: string
}) {
  return apiRequest<InvestmentWatch>('/investing/watches', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listInvestmentReviews(watchId?: string, signal?: AbortSignal) {
  return apiRequest<InvestmentReview[]>('/investing/reviews', {
    method: 'GET',
    query: { watchId },
    signal,
  })
}

export function createInvestmentReview(input: {
  watchId: string
  reviewDate?: string
  conclusion: string
  evidenceResourceId?: string
  confidence?: number
  nextAction?: string
}) {
  return apiRequest<InvestmentReview>('/investing/reviews', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
