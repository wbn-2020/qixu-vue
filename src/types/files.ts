export type FileRecordStatus = 'PENDING' | 'ACTIVE' | 'QUARANTINED' | 'FAILED' | 'ARCHIVED'

export interface FileLink {
  id: string
  entityType: string
  entityId: string
  relationType: string
  status: 'ACTIVE' | 'ARCHIVED'
  version: number
}

export interface FileRecord {
  id: string
  storageProvider: string
  originalName: string
  extension?: string
  sizeBytes: number
  contentType?: string
  sha256: string
  usage: string
  createdAt: string
  updatedAt: string
  archivedAt?: string
  status: FileRecordStatus
  version: number
  links: FileLink[]
}

export interface FilePage {
  files: FileRecord[]
  nextCursor?: string
}

export interface ListFilesParams {
  cursor?: string
  limit?: number
  includeArchived?: boolean
}
