export interface AnalyticsPoint {
  date: string
  completedTasks: number
  focusSeconds: number
  reviewCompleted: boolean
}

export interface AnalyticsSummary {
  range: 7 | 30 | 90
  from: string
  to: string
  timezone: string
  summary: {
    completedTasks: number
    focusSeconds: number
    processedInboxItems: number
    completedReviews: number
  }
  metrics: Array<{ metricKey: string; points: Array<{ date: string; value: number }> }>
}
