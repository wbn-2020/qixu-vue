import { apiRequest } from '@/api/client'
import type { DailyReview, SaveDailyReviewInput } from '@/types/reviews'

export function getDailyReview(date: string, signal?: AbortSignal) {
  return apiRequest<DailyReview>('/reviews/daily', {
    method: 'GET',
    query: { date },
    signal,
  })
}

export function saveDailyReview(date: string, input: SaveDailyReviewInput) {
  return apiRequest<DailyReview>(`/reviews/daily/${date}`, {
    method: 'PUT',
    body: input,
    idempotent: true,
  })
}
