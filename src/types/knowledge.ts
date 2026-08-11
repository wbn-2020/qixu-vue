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
  createdAt: string
  version: number
}

export interface KnowledgeResourcePage {
  resources: KnowledgeResource[]
  nextCursor?: string
}

export interface SearchResult {
  resourceId: string
  resourceTitle?: string
  chunkId: string
  content: string
}

export interface SearchResponse {
  keyword: string
  items: SearchResult[]
}

export interface Citation {
  resourceId: string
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
