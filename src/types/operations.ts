export type OperationJobStatus = 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'

export interface OperationBuild {
  service: string
  version: string
  buildTime?: string
  commitRef: string
}

export interface OperationJob {
  id: string
  jobType: string
  referenceType: string
  referenceId: string
  status: OperationJobStatus
  runAfter: string
  attemptCount: number
  maxAttempts: number
  lockedAt?: string
  workerHint?: string
  lastError?: string
  createdAt: string
  updatedAt: string
  finishedAt?: string
  version: number
}

export type ReleaseEnvironment = 'LOCAL' | 'TEST' | 'STAGING' | 'PRODUCTION'
export type ReleaseStatus = 'PLANNED' | 'PREPARING' | 'DEPLOYED' | 'FAILED' | 'ROLLED_BACK' | 'CANCELLED'

export interface ReleaseRecord {
  id: string
  versionLabel: string
  commitRef?: string
  artifactDigest?: string
  environmentCode: ReleaseEnvironment
  status: ReleaseStatus
  notes?: string
  requestedAt: string
  startedAt?: string
  finishedAt?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface CreateReleaseRecordRequest {
  versionLabel: string
  commitRef?: string
  artifactDigest?: string
  environmentCode: ReleaseEnvironment
  notes?: string
}

export interface UpdateReleaseRecordRequest {
  expectedVersion: number
  status: ReleaseStatus
  notes?: string
}

export type BackupType = 'FULL' | 'DATABASE' | 'FILES' | 'CONFIG'
export type BackupStatus = 'PLANNED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
export type BackupVerificationStatus = 'NOT_VERIFIED' | 'VERIFYING' | 'PASSED' | 'FAILED'

export interface BackupRecord {
  id: string
  backupType: BackupType
  storageProvider: string
  locatorHint?: string
  status: BackupStatus
  verificationStatus: BackupVerificationStatus
  sizeBytes?: number
  sha256?: string
  notes?: string
  requestedAt: string
  startedAt?: string
  finishedAt?: string
  verifiedAt?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface CreateBackupRecordRequest {
  backupType: BackupType
  storageProvider: string
  locatorHint?: string
  notes?: string
}

export interface UpdateBackupRecordRequest {
  expectedVersion: number
  status: BackupStatus
  verificationStatus: BackupVerificationStatus
  sizeBytes?: number
  sha256?: string
  notes?: string
}

export interface OperationOverview {
  build: OperationBuild
  jobsByStatus: Record<OperationJobStatus, number>
  recentJobs: OperationJob[]
  latestRelease?: ReleaseRecord
  latestBackup?: BackupRecord
}
