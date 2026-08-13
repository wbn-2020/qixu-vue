import { apiRequest } from '@/api/client'
import type {
  AskStoredResponse,
  KnowledgeCollection,
  KnowledgeDeletionRequest,
  KnowledgeProposal,
  KnowledgeProposalDecisionRequest,
  KnowledgeProposalStatus,
  KnowledgeResource,
  KnowledgeResourcePage,
  KnowledgeResourceUpdateRequest,
  KnowledgeResourceVersion,
  SearchResponse,
} from '@/types/knowledge'

export function listKnowledgeCollections(signal?: AbortSignal) {
  return apiRequest<KnowledgeCollection[]>('/knowledge/collections', {
    method: 'GET',
    query: { limit: 50 },
    signal,
  })
}

export function createKnowledgeCollection(input: { name: string; description?: string }) {
  return apiRequest<KnowledgeCollection>('/knowledge/collections', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listKnowledgeResources(collectionId?: string, signal?: AbortSignal) {
  return apiRequest<{ items: KnowledgeResource[]; nextCursor?: string }>('/knowledge/resources', {
    method: 'GET',
    query: { limit: 50, collectionId },
    signal,
  }).then((page): KnowledgeResourcePage => ({
    resources: page.items,
    nextCursor: page.nextCursor,
  }))
}

export function createKnowledgeResource(input: {
  title: string
  content: string
  sourceType?: string
  sourceUrl?: string
  collectionId?: string
}) {
  return apiRequest<KnowledgeResource>('/knowledge/resources', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function getKnowledgeResource(resourceId: string, signal?: AbortSignal) {
  return apiRequest<KnowledgeResource>(`/knowledge/resources/${resourceId}`, {
    method: 'GET',
    signal,
  })
}

export function updateKnowledgeResource(
  resourceId: string,
  input: KnowledgeResourceUpdateRequest,
) {
  return apiRequest<KnowledgeResource>(`/knowledge/resources/${resourceId}`, {
    method: 'PUT',
    body: input,
    idempotent: true,
  })
}

export function listKnowledgeResourceVersions(resourceId: string, signal?: AbortSignal) {
  return apiRequest<KnowledgeResourceVersion[]>(`/knowledge/resources/${resourceId}/versions`, {
    method: 'GET',
    signal,
  })
}

export function archiveKnowledgeResource(resourceId: string, expectedVersion: number) {
  return apiRequest<void>(`/knowledge/resources/${resourceId}/archive`, {
    method: 'POST',
    query: { expectedVersion },
    idempotent: true,
  })
}

export function requestKnowledgeResourceDeletion(resourceId: string, expectedVersion: number) {
  return apiRequest<KnowledgeDeletionRequest>(`/knowledge/resources/${resourceId}/deletion-request`, {
    method: 'POST',
    query: { expectedVersion },
    idempotent: true,
  })
}

export function getKnowledgeResourceDeletionRequest(resourceId: string, signal?: AbortSignal) {
  return apiRequest<KnowledgeDeletionRequest>(`/knowledge/resources/${resourceId}/deletion-request`, {
    method: 'GET',
    signal,
  })
}

export function searchKnowledge(keyword: string, signal?: AbortSignal) {
  return apiRequest<SearchResponse>('/knowledge/search', {
    method: 'GET',
    query: { keyword, limit: 20 },
    signal,
  })
}

export function askKnowledge(question: string, resourceIds: string[]) {
  return apiRequest<AskStoredResponse>('/knowledge/ask', {
    method: 'POST',
    body: { question, resourceIds },
    idempotent: true,
  })
}

export function listKnowledgeProposals(status?: KnowledgeProposalStatus, signal?: AbortSignal) {
  return apiRequest<KnowledgeProposal[]>('/knowledge/proposals', {
    method: 'GET',
    query: { status },
    signal,
  })
}

export function decideKnowledgeProposal(
  proposalId: string,
  input: KnowledgeProposalDecisionRequest,
) {
  return apiRequest<KnowledgeProposal>(`/knowledge/proposals/${proposalId}/decision`, {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
