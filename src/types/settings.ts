export interface WorkspaceSettings {
  id: string
  name: string
  timezone: string
  locale: string
  status: 'ACTIVE' | 'ARCHIVED'
  createdAt: string
  updatedAt: string
  version: number
}
