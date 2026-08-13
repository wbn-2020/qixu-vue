export interface AiProviderSetting {
  id: string
  type: string
  endpoint: string
  configured: boolean
  enabled: boolean
  models: string[]
}

export interface AiSettings {
  activeProvider?: string
  activeModel?: string
  providers: AiProviderSetting[]
}

export interface AiSettingsUpdateRequest {
  providerId: string
  model: string
}

export type AiUsageStatus = 'SUCCEEDED' | 'FAILED' | 'CANCELLED'

export interface AiUsageSummary {
  totalCalls: number
  succeededCalls: number
  failedCalls: number
  promptTokens: number
  completionTokens: number
  estimatedCost: number
  averageLatencyMs: number
}

export interface AiUsageRecord {
  id: string
  conversationId?: string
  provider: string
  model: string
  operationType: string
  referenceType?: string
  referenceId?: string
  promptTokens: number
  completionTokens: number
  estimatedCost: number
  latencyMs?: number
  status: AiUsageStatus
  errorCode?: string
  createdAt: string
}

export interface AiUsageOverview {
  summary: AiUsageSummary
  records: AiUsageRecord[]
}
