export type AutomationStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED'

export type AutomationTriggerType = 'MANUAL' | 'SCHEDULE'

export type AutomationActionType =
  | 'SYSTEM_HEALTH_SNAPSHOT'
  | 'TASK_DUE_REMINDER'
  | 'DAILY_REVIEW_REMINDER'
  | 'DAILY_REPORT_DRAFT'
  | 'WEEKLY_REPORT_DRAFT'

export type AutomationRunStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'SKIPPED'

export type AutomationDeliveryType = 'REMINDER' | 'REPORT_DRAFT'

export type AutomationDeliveryStatus = 'UNREAD' | 'READ' | 'ARCHIVED'

export interface Automation {
  id: string
  name: string
  description?: string
  status: AutomationStatus
  triggerType: AutomationTriggerType
  cronExpression?: string
  timezone: string
  actionType: AutomationActionType
  riskLevel: 'LOW'
  maxRunsPerDay: number
  nextRunAt?: string
  lastRunAt?: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface CreateAutomationRequest {
  name: string
  description?: string
  triggerType: AutomationTriggerType
  cronExpression?: string
  timezone: string
  actionType: AutomationActionType
  maxRunsPerDay: number
}

export interface UpdateAutomationRequest extends CreateAutomationRequest {
  expectedVersion: number
}

export interface AutomationRun {
  id: string
  workflowId: string
  workflowName: string
  revisionNo: number
  triggerType: string
  status: AutomationRunStatus
  requestedAt: string
  effectiveAt: string
  startedAt?: string
  finishedAt?: string
  attemptNo: number
  resultSummary?: string
  errorCode?: string
  errorMessage?: string
  retryOfRunId?: string
  deliveryId?: string
  deliveryType?: AutomationDeliveryType
}

export interface AutomationRunQuery {
  workflowId?: string
  limit?: number
}

export interface AutomationDelivery {
  id: string
  workflowId: string
  workflowName: string
  originRunId: string
  deliveryType: AutomationDeliveryType
  actionType: AutomationActionType
  title: string
  content: string
  periodStart?: string
  periodEnd?: string
  status: AutomationDeliveryStatus
  providerId?: string
  model?: string
  metadata?: Record<string, unknown>
  readAt?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface AutomationDeliveryQuery {
  status?: AutomationDeliveryStatus
  deliveryType?: AutomationDeliveryType
  limit?: number
}

export interface UpdateAutomationDeliveryDraftRequest {
  expectedVersion: number
  title: string
  content: string
}
