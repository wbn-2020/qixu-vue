export type DailyReviewStatus = 'DRAFT' | 'COMPLETED'

export interface DailyReview {
  id: string
  reviewDate: string
  mainOutput?: string
  blocker?: string
  energyLevel?: number
  learning?: string
  tomorrowFocus?: string
  status: DailyReviewStatus
  updatedAt?: string
  version: number
}

export interface SaveDailyReviewInput {
  mainOutput: string
  blocker: string
  learning?: string
  energyLevel?: number
  tomorrowFocus: string
  expectedVersion?: number
}
