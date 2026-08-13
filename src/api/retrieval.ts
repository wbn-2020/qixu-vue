import { apiRequest } from '@/api/client'
import type {
  CreateRetrievalEvaluationSetRequest,
  CreateRetrievalIndexRequest,
  RetrievalCapabilities,
  RetrievalEvaluation,
  RetrievalEvaluationDetail,
  RetrievalEvaluationSet,
  RetrievalIndex,
  RetrievalIndexGeneration,
  RetrievalSearchRequest,
  RetrievalSearchResponse,
  RunRetrievalEvaluationRequest,
} from '@/types/retrieval'

export function getRetrievalCapabilities(signal?: AbortSignal) {
  return apiRequest<RetrievalCapabilities>('/retrieval/capabilities', {
    method: 'GET',
    signal,
  })
}

export function listRetrievalIndexes(signal?: AbortSignal) {
  return apiRequest<RetrievalIndex[]>('/retrieval/indexes', {
    method: 'GET',
    query: { limit: 50 },
    signal,
  })
}

export function createRetrievalIndex(input: CreateRetrievalIndexRequest) {
  return apiRequest<RetrievalIndex>('/retrieval/indexes', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function rebuildRetrievalIndex(id: string, expectedVersion: number) {
  return apiRequest<RetrievalIndex>(`/retrieval/indexes/${id}/rebuild`, {
    method: 'POST',
    body: { expectedVersion },
    idempotent: true,
  })
}

export function activateRetrievalIndex(id: string, expectedVersion: number) {
  return apiRequest<RetrievalIndex>(`/retrieval/indexes/${id}/activate`, {
    method: 'POST',
    body: { expectedVersion },
    idempotent: true,
  })
}

export function listRetrievalIndexGenerations(id: string, signal?: AbortSignal) {
  return apiRequest<RetrievalIndexGeneration[]>(`/retrieval/indexes/${id}/generations`, {
    method: 'GET',
    query: { limit: 50 },
    signal,
  })
}

export function activateRetrievalIndexGeneration(
  indexId: string,
  generationId: string,
  expectedIndexVersion: number,
  expectedGenerationVersion: number,
) {
  return apiRequest<RetrievalIndex>(`/retrieval/indexes/${indexId}/generations/${generationId}/activate`, {
    method: 'POST',
    body: { expectedIndexVersion, expectedGenerationVersion },
    idempotent: true,
  })
}

export function retireRetrievalIndexGeneration(
  indexId: string,
  generationId: string,
  expectedVersion: number,
) {
  return apiRequest<void>(`/retrieval/indexes/${indexId}/generations/${generationId}/retire`, {
    method: 'POST',
    body: { expectedVersion },
    idempotent: true,
  })
}

export function listRetrievalEvaluationSets(signal?: AbortSignal) {
  return apiRequest<RetrievalEvaluationSet[]>('/retrieval/evaluation-sets', {
    method: 'GET',
    query: { limit: 50 },
    signal,
  })
}

export function createRetrievalEvaluationSet(input: CreateRetrievalEvaluationSetRequest) {
  return apiRequest<RetrievalEvaluationSet>('/retrieval/evaluation-sets', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listRetrievalEvaluations(signal?: AbortSignal) {
  return apiRequest<RetrievalEvaluation[]>('/retrieval/evaluations', {
    method: 'GET',
    query: { limit: 50 },
    signal,
  })
}

export function getRetrievalEvaluation(id: string, signal?: AbortSignal) {
  return apiRequest<RetrievalEvaluationDetail>(`/retrieval/evaluations/${id}`, {
    method: 'GET',
    signal,
  })
}

export function runRetrievalEvaluation(input: RunRetrievalEvaluationRequest) {
  return apiRequest<RetrievalEvaluation>('/retrieval/evaluations', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function searchRetrieval(input: RetrievalSearchRequest, signal?: AbortSignal) {
  return apiRequest<RetrievalSearchResponse>('/retrieval/search', {
    method: 'POST',
    body: input,
    signal,
  })
}
