export interface StorageProviderStatus {
  providerId: string
  enabled: boolean
  configured: boolean
  active: boolean
}

export type StorageMigrationPhase = 'INVENTORY' | 'COPY' | 'VERIFY'
export type StorageMigrationStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'PAUSED'
  | 'READY_TO_VERIFY'
  | 'SUCCEEDED'
  | 'FAILED'

export type StorageMigrationItemStatus =
  | 'PENDING'
  | 'COPYING'
  | 'COPIED'
  | 'VERIFY_PENDING'
  | 'VERIFYING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'DRY_RUN'

export interface StorageStatus {
  activeProvider: string
  workerEnabled: boolean
  providers: StorageProviderStatus[]
  migrationsByStatus: Record<string, number>
}

export interface StorageMigrationItem {
  id: string
  fileObjectId: string
  sizeBytes: number
  sha256: string
  status: StorageMigrationItemStatus
  attemptCount: number
  maxAttempts: number
  pointerSwitched: boolean
  errorCode?: string
  errorSummary?: string
  copiedAt?: string
  verifiedAt?: string
  switchedAt?: string
  version: number
}

export interface StorageMigration {
  id: string
  sourceProvider: string
  targetProvider: string
  dryRun: boolean
  batchSize: number
  includeArchived: boolean
  phase: StorageMigrationPhase
  status: StorageMigrationStatus
  totalItems: number
  processedItems: number
  verifiedItems: number
  failedItems: number
  totalBytes: number
  copiedBytes: number
  progressPercent: number
  errorCode?: string
  errorSummary?: string
  startedAt?: string
  finishedAt?: string
  verifiedAt?: string
  createdAt: string
  updatedAt: string
  version: number
  items: StorageMigrationItem[]
}

export interface CreateStorageMigrationRequest {
  sourceProvider: string
  targetProvider: string
  dryRun: boolean
  batchSize: number
  includeArchived: boolean
}
