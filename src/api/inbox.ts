import { apiRequest } from '@/api/client'
import type {
  CreateInboxItemInput,
  InboxItem,
  InboxPage,
  ListInboxParams,
  TriageInboxItemInput,
} from '@/types/inbox'

export function listInboxItems(params: ListInboxParams = {}, signal?: AbortSignal) {
  return apiRequest<InboxPage>('/inbox', {
    method: 'GET',
    query: { ...params },
    signal,
  })
}

export function createInboxItem(input: CreateInboxItemInput) {
  return apiRequest<InboxItem>('/inbox', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function triageInboxItem(itemId: string, input: TriageInboxItemInput) {
  return apiRequest<InboxItem>(`/inbox/${itemId}/process`, {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
