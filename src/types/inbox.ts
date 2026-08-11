export type InboxItemStatus = 'PENDING' | 'PROCESSED' | 'ARCHIVED'

export interface InboxItem {
  id: string
  title?: string
  content?: string
  type: string
  sourceUrl?: string
  status: InboxItemStatus
  projectId?: string
  projectName?: string
  createdAt: string
  updatedAt?: string
  version: number
}

export interface InboxPage {
  items: InboxItem[]
  nextCursor?: string
}

export interface ListInboxParams {
  status?: InboxItemStatus
  q?: string
  cursor?: string
  limit?: number
}

export interface CreateInboxItemInput {
  title?: string
  content: string
  type: string
  sourceUrl?: string
}

export interface TriageInboxItemInput {
  action: 'CREATE_TASK' | 'LINK_PROJECT' | 'KEEP_AS_NOTE' | 'ARCHIVE'
  projectId?: string
  expectedVersion: number
}
