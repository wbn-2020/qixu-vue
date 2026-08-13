export interface KnowledgeCollection {
  id: string
  name: string
  description?: string
  status: 'ACTIVE' | 'ARCHIVED'
  createdAt: string
  updatedAt: string
  version: number
}

export interface KnowledgeResource {
  id: string
  collectionId?: string
  title: string
  sourceType: string
  parseStatus: string
  summary?: string
  status: KnowledgeResourceStatus
  currentVersionId?: string
  currentVersionNumber?: number
  currentContentHash?: string
  createdAt: string
  version: number
}

export type KnowledgeResourceStatus = 'ACTIVE' | 'ARCHIVED' | 'DELETION_PENDING' | 'DELETED'

export interface KnowledgeResourceVersion {
  id: string
  versionNumber: number
  title: string
  sourceType: string
  contentHash: string
  createdByType: 'USER' | 'AI' | 'IMPORT' | 'SYSTEM'
  createdAt: string
}

export interface KnowledgeResourceUpdateRequest {
  title: string
  content: string
  sourceType: string
  sourceUrl?: string
  collectionId?: string
  expectedVersion: number
}

export type KnowledgeDeletionRequestStatus = 'PENDING' | 'PROCESSING' | 'FAILED' | 'COMPLETED'
export type KnowledgeDeletionEvidenceStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED'

export interface KnowledgeDeletionEvidence {
  id: string
  providerCode: string
  operationType: string
  status: KnowledgeDeletionEvidenceStatus
  evidenceRef?: string
  errorCode?: string
  errorMessage?: string
  completedAt?: string
}

export interface KnowledgeDeletionRequest {
  id: string
  resourceId: string
  resourceVersionId: string
  status: KnowledgeDeletionRequestStatus
  requestedAt: string
  startedAt?: string
  completedAt?: string
  lastErrorCode?: string
  lastErrorMessage?: string
  attemptCount: number
  version: number
  evidence: KnowledgeDeletionEvidence[]
}

export interface KnowledgeResourcePage {
  resources: KnowledgeResource[]
  nextCursor?: string
}

export interface SearchResult {
  resourceId: string
  resourceTitle?: string
  resourceVersionId: string
  resourceVersionNumber: number
  resourceContentHash: string
  chunkId: string
  content: string
}

export interface SearchResponse {
  keyword: string
  items: SearchResult[]
}

export interface Citation {
  resourceId: string
  resourceVersionId: string
  resourceVersionNumber: number
  resourceContentHash: string
  chunkId: string
  quote: string
}

export interface AskStoredResponse {
  conversationId: string
  messageId: string
  answer: {
    provider: string
    model: string
    answer: string
    citations: Citation[]
    proposalId?: string
  }
}

export type KnowledgeProposalStatus = 'DRAFT' | 'CONFIRMED' | 'REJECTED'
export type KnowledgeProposalExecutionStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED'
export type KnowledgeProposalDecision = 'CONFIRM' | 'REJECT'

export interface KnowledgeProposal {
  id: string
  conversationId?: string
  proposalType: 'TASK' | 'NOTE'
  title?: string
  content: string
  targetJson?: string
  status: KnowledgeProposalStatus
  executionStatus: KnowledgeProposalExecutionStatus
  executedEntityType?: string
  executedEntityId?: string
  executionErrorCode?: string
  createdAt: string
  updatedAt: string
  executedAt?: string
  version: number
}

export interface KnowledgeProposalDecisionRequest {
  decision: KnowledgeProposalDecision
  expectedVersion: number
}
