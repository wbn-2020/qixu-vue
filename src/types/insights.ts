export type InsightSourceType = 'RSS_ATOM' | 'GITHUB_RELEASES' | 'GITHUB_ISSUES'

export type InsightSourceStatus = 'ACTIVE' | 'PAUSED'

export type InsightSyncTriggerType = 'MANUAL' | 'SCHEDULE'

export type InsightSyncStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'NOT_MODIFIED'

export interface InsightSource {
  id: string
  name: string
  sourceType: InsightSourceType
  status: InsightSourceStatus
  feedUrl?: string
  githubRepository?: string
  syncIntervalMinutes: number
  nextSyncAt?: string
  lastSyncAt?: string
  lastErrorCode?: string
  lastErrorMessage?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface InsightSyncRun {
  id: string
  sourceId: string
  sourceName: string
  jobId?: string
  triggerType: InsightSyncTriggerType
  status: InsightSyncStatus
  requestedAt: string
  startedAt?: string
  finishedAt?: string
  httpStatus?: number
  fetchedCount: number
  createdCount: number
  updatedCount: number
  skippedCount: number
  errorCode?: string
  errorMessage?: string
  version: number
}

export interface InsightItem {
  id: string
  sourceId: string
  sourceName: string
  sourceType: InsightSourceType
  externalId: string
  canonicalUrl: string
  title: string
  summary?: string
  contentText?: string
  author?: string
  publishedAt?: string
  metadata?: Record<string, unknown>
  firstSeenAt: string
  lastSeenAt: string
  updatedAt: string
  version: number
}

export interface CreateInsightSourceRequest {
  name: string
  sourceType: InsightSourceType
  feedUrl?: string
  githubRepository?: string
  syncIntervalMinutes: number
}

export interface UpdateInsightSourceRequest extends CreateInsightSourceRequest {
  expectedVersion: number
}

export interface InsightItemQuery {
  sourceId?: string
  limit?: number
}
