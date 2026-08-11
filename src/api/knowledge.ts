import { apiRequest } from '@/api/client'
import type {
  AskStoredResponse,
  KnowledgeCollection,
  KnowledgeResource,
  KnowledgeResourcePage,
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
