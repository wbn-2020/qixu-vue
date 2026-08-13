import { apiRequest } from '@/api/client'
import type {
  BackupRecord,
  CreateBackupRecordRequest,
  CreateReleaseRecordRequest,
  OperationJob,
  OperationJobStatus,
  OperationOverview,
  ReleaseRecord,
  UpdateBackupRecordRequest,
  UpdateReleaseRecordRequest,
} from '@/types/operations'

export function getOperationOverview(signal?: AbortSignal) {
  return apiRequest<OperationOverview>('/operations/overview', {
    method: 'GET',
    signal,
  })
}

export function listOperationJobs(
  query: { jobType?: string; status?: OperationJobStatus; limit?: number } = {},
  signal?: AbortSignal,
) {
  return apiRequest<OperationJob[]>('/operations/jobs', {
    method: 'GET',
    query: {
      jobType: query.jobType,
      status: query.status,
      limit: query.limit ?? 50,
    },
    signal,
  })
}

export function listReleaseRecords(limit = 30, signal?: AbortSignal) {
  return apiRequest<ReleaseRecord[]>('/operations/releases', {
    method: 'GET',
    query: { limit },
    signal,
  })
}

export function createReleaseRecord(input: CreateReleaseRecordRequest) {
  return apiRequest<ReleaseRecord>('/operations/releases', {
    method: 'POST',
    body: input,
  })
}

export function updateReleaseRecord(id: string, input: UpdateReleaseRecordRequest) {
  return apiRequest<ReleaseRecord>(`/operations/releases/${id}`, {
    method: 'PATCH',
    body: input,
  })
}

export function listBackupRecords(limit = 30, signal?: AbortSignal) {
  return apiRequest<BackupRecord[]>('/operations/backups', {
    method: 'GET',
    query: { limit },
    signal,
  })
}

export function createBackupRecord(input: CreateBackupRecordRequest) {
  return apiRequest<BackupRecord>('/operations/backups', {
    method: 'POST',
    body: input,
  })
}

export function updateBackupRecord(id: string, input: UpdateBackupRecordRequest) {
  return apiRequest<BackupRecord>(`/operations/backups/${id}`, {
    method: 'PATCH',
    body: input,
  })
}
