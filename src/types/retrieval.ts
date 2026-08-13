export type RetrievalMode = 'MYSQL_FULLTEXT' | 'VECTOR' | 'HYBRID'

export type RetrievalIndexStatus =
  | 'DRAFT'
  | 'BUILDING'
  | 'VERIFYING'
  | 'READY'
  | 'ACTIVE'
  | 'FAILED'
  | 'RETIRED'

export type RetrievalProviderRole = 'FULLTEXT' | 'EMBEDDING' | 'VECTOR' | 'RERANK'

export type RetrievalAvailability = 'AVAILABLE' | 'DEGRADED' | 'DISABLED' | 'UNAVAILABLE'

export type RetrievalEvaluationStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'

export interface RetrievalModelCapability {
  code: string
  name: string
  dimension?: number
  enabled?: boolean
}

export interface RetrievalProviderCapability {
  code: string
  name: string
  roles: RetrievalProviderRole[]
  supportedModes: RetrievalMode[]
  configured: boolean
  enabled: boolean
  message?: string
  models?: RetrievalModelCapability[]
  availability?: RetrievalAvailability
  available?: boolean
  defaultEnabled?: boolean
  degraded?: boolean
  degradationReason?: string
  fallbackProviderCode?: string
  dataResidency?: string
}

export interface RetrievalCapabilities {
  supportedModes: RetrievalMode[]
  providers: RetrievalProviderCapability[]
  defaultMode?: RetrievalMode
  evaluationEnabled: boolean
  activeIndexId?: string
  fullTextFallbackEnabled: boolean
  shadowSearchSupported?: boolean
  shadowDefaultEnabled?: boolean
  degraded?: boolean
  degradationReason?: string
  defaultDisabledModes?: RetrievalMode[]
}

export interface RetrievalShadowConfiguration {
  enabled: boolean
  compareOnly?: boolean
  indexId?: string
  indexName?: string
  retrievalMode?: RetrievalMode
  providerCode?: string
  embeddingModel?: string
  trafficPercent?: number
}

export interface RetrievalIndex {
  id: string
  name: string
  retrievalMode: RetrievalMode
  providerCode: string
  providerName?: string
  embeddingModel?: string
  embeddingDimension?: number
  schemaVersion: string
  indexVersion: number
  namespaceRef?: string
  status: RetrievalIndexStatus
  isActive: boolean
  sourceResourceCount: number
  indexedReferenceCount: number
  pendingReferenceCount: number
  failedReferenceCount: number
  lastBuiltAt?: string
  lastVerifiedAt?: string
  lastErrorCode?: string
  lastErrorMessage?: string
  shadowEnabled?: boolean
  shadow?: RetrievalShadowConfiguration
  fallbackMode?: RetrievalMode
  degraded?: boolean
  degradationReason?: string
  configurationSnapshot?: Record<string, unknown>
  createdAt: string
  updatedAt: string
  version: number
}

export interface RetrievalIndexGeneration {
  id: string
  retrievalIndexId: string
  generationNumber: number
  namespaceRef?: string
  providerCode: string
  embeddingModel?: string
  embeddingDimension?: number
  status: RetrievalIndexStatus
  active: boolean
  documentCount: number
  vectorCount: number
  lastErrorCode?: string
  lastErrorMessage?: string
  builtAt?: string
  verifiedAt?: string
  retiredAt?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface CreateRetrievalIndexRequest {
  name: string
  retrievalMode: RetrievalMode
  providerCode: string
  embeddingModel?: string
  schemaVersion: string
}

export interface RetrievalEvaluationSet {
  id: string
  name: string
  description?: string
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  queryCount: number
  labeledQueryCount: number
  sensitiveCaseCount: number
  emptyQueryCount?: number
  createdAt: string
  updatedAt: string
  version: number
}

export interface CreateRetrievalEvaluationSetRequest {
  name: string
  description?: string
  cases: Array<{
    query: string
    expectedResourceId?: string
    expectedChunkId?: string
    relevanceGrade?: number
    expectedEmpty?: boolean
  }>
}

export interface RetrievalEvaluationMetrics {
  recallAtK?: number
  mrr?: number
  ndcg?: number
  citationSupportRate?: number
  emptyResultRate?: number
  averageLatencyMs?: number
  p95LatencyMs?: number
}

export interface RetrievalEvaluation {
  id: string
  evaluationSetId: string
  evaluationSetName?: string
  retrievalIndexId: string
  retrievalIndexName?: string
  status: RetrievalEvaluationStatus
  requestedAt: string
  startedAt?: string
  finishedAt?: string
  totalCases: number
  completedCases: number
  passedCases?: number
  metrics?: RetrievalEvaluationMetrics
  errorCode?: string
  errorMessage?: string
  version: number
}

export interface RetrievalEvaluationCaseResult {
  id: string
  query: string
  status: 'PASSED' | 'FAILED' | 'SKIPPED'
  expectedReferenceCount?: number
  matchedReferenceCount?: number
  topResultSummary?: string
  reason?: string
  expectedEmpty?: boolean
  returnedEmpty?: boolean
  latencyMs?: number
}

export interface RetrievalEvaluationDetail extends RetrievalEvaluation {
  configurationSnapshot?: Record<string, unknown>
  summary?: string
  cases?: RetrievalEvaluationCaseResult[]
}

export interface RunRetrievalEvaluationRequest {
  evaluationSetId: string
  retrievalIndexId: string
  topK?: number
  shadow?: boolean
}

export interface RetrievalSearchRequest {
  query: string
  topK: number
  resourceIds: string[]
  shadow: boolean
  retrievalMode?: RetrievalMode
  retrievalIndexId?: string
}

export interface RetrievalSearchExplanationSignal {
  code?: string
  label: string
  value?: string | number | boolean
  description?: string
}

export interface RetrievalSearchExplanation {
  summary?: string
  lexicalTerms?: string[]
  vectorSimilarity?: number
  fusionStrategy?: string
  rerankReason?: string
  signals?: Array<RetrievalSearchExplanationSignal | string>
}

export interface RetrievalSearchHit {
  id?: string
  rank?: number
  resourceId: string
  resourceTitle?: string
  chunkId?: string
  content?: string
  snippet?: string
  lexicalScore?: number
  vectorScore?: number
  fusedScore?: number
  rerankScore?: number
  explanationSignals?: Array<RetrievalSearchExplanationSignal | string>
  explanation?: RetrievalSearchExplanation | Array<RetrievalSearchExplanationSignal | string>
}

export interface RetrievalSearchResultSet {
  label?: string
  retrievalMode?: RetrievalMode
  providerCode?: string
  indexId?: string
  indexName?: string
  latencyMs?: number
  totalHits?: number
  fallbackUsed?: boolean
  degraded?: boolean
  degradationReason?: string
  hits: RetrievalSearchHit[]
}

export interface RetrievalSearchResponse {
  query?: string
  shadow?: boolean
  configurationSnapshot?: Record<string, unknown>
  primary: RetrievalSearchResultSet
  shadowResult?: RetrievalSearchResultSet
}
