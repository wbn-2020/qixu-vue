import { apiRequest } from '@/api/client'
import type {
  Automation,
  AutomationDelivery,
  AutomationDeliveryQuery,
  AutomationRun,
  AutomationRunQuery,
  CreateAutomationRequest,
  UpdateAutomationDeliveryDraftRequest,
  UpdateAutomationRequest,
} from '@/types/automations'

export function listAutomations(signal?: AbortSignal) {
  return apiRequest<Automation[]>('/automations', {
    method: 'GET',
    signal,
  })
}

export function createAutomation(input: CreateAutomationRequest) {
  return apiRequest<Automation>('/automations', {
    method: 'POST',
    body: input,
  })
}

export function updateAutomation(id: string, input: UpdateAutomationRequest) {
  return apiRequest<Automation>(`/automations/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function activateAutomation(id: string, expectedVersion: number) {
  return apiRequest<Automation>(`/automations/${id}/activate`, {
    method: 'POST',
    query: { expectedVersion },
  })
}

export function pauseAutomation(id: string, expectedVersion: number) {
  return apiRequest<Automation>(`/automations/${id}/pause`, {
    method: 'POST',
    query: { expectedVersion },
  })
}

export function runAutomation(id: string) {
  return apiRequest<AutomationRun>(`/automations/${id}/run`, {
    method: 'POST',
    idempotent: true,
  })
}

export function listAutomationRuns(query: AutomationRunQuery = {}, signal?: AbortSignal) {
  return apiRequest<AutomationRun[]>('/automation-runs', {
    method: 'GET',
    query: {
      workflowId: query.workflowId,
      limit: query.limit ?? 50,
    },
    signal,
  })
}

export function retryAutomationRun(id: string) {
  return apiRequest<AutomationRun>(`/automation-runs/${id}/retry`, {
    method: 'POST',
    idempotent: true,
  })
}

export function cancelAutomationRun(id: string) {
  return apiRequest<AutomationRun>(`/automation-runs/${id}/cancel`, {
    method: 'POST',
  })
}

export function listAutomationDeliveries(query: AutomationDeliveryQuery = {}, signal?: AbortSignal) {
  return apiRequest<AutomationDelivery[]>('/automation-deliveries', {
    method: 'GET',
    query: {
      status: query.status,
      deliveryType: query.deliveryType,
      limit: query.limit ?? 50,
    },
    signal,
  })
}

export function getAutomationDelivery(id: string, signal?: AbortSignal) {
  return apiRequest<AutomationDelivery>(`/automation-deliveries/${id}`, {
    method: 'GET',
    signal,
  })
}

export function updateAutomationDeliveryDraft(id: string, input: UpdateAutomationDeliveryDraftRequest) {
  return apiRequest<AutomationDelivery>(`/automation-deliveries/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function readAutomationDelivery(id: string, expectedVersion: number) {
  return apiRequest<AutomationDelivery>(`/automation-deliveries/${id}/read`, {
    method: 'POST',
    query: { expectedVersion },
    idempotent: true,
  })
}

export function archiveAutomationDelivery(id: string, expectedVersion: number) {
  return apiRequest<AutomationDelivery>(`/automation-deliveries/${id}/archive`, {
    method: 'POST',
    query: { expectedVersion },
    idempotent: true,
  })
}
