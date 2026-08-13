import { apiRequest } from '@/api/client'
import type {
  CreateStorageMigrationRequest,
  StorageMigration,
  StorageStatus,
} from '@/types/storage'

export function getStorageStatus(signal?: AbortSignal) {
  return apiRequest<StorageStatus>('/storage/status', {
    method: 'GET',
    signal,
  })
}

export function listStorageMigrations(limit = 30, signal?: AbortSignal) {
  return apiRequest<StorageMigration[]>('/storage/migrations', {
    method: 'GET',
    query: { limit },
    signal,
  })
}

export function getStorageMigration(id: string, signal?: AbortSignal) {
  return apiRequest<StorageMigration>(`/storage/migrations/${id}`, {
    method: 'GET',
    signal,
  })
}

export function createStorageMigration(input: CreateStorageMigrationRequest) {
  return apiRequest<StorageMigration>('/storage/migrations', {
    method: 'POST',
    body: input,
  })
}

export function pauseStorageMigration(id: string) {
  return apiRequest<StorageMigration>(`/storage/migrations/${id}/pause`, {
    method: 'POST',
  })
}

export function resumeStorageMigration(id: string) {
  return apiRequest<StorageMigration>(`/storage/migrations/${id}/resume`, {
    method: 'POST',
  })
}

export function verifyStorageMigration(id: string) {
  return apiRequest<StorageMigration>(`/storage/migrations/${id}/verify`, {
    method: 'POST',
  })
}
