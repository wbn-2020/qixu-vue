export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'ARCHIVED'

export interface Project {
  id: string
  name: string
  description?: string
  status: ProjectStatus
  dueDate?: string
  completedTaskCount: number
  totalTaskCount: number
  updatedAt?: string
  version: number
}

export interface ProjectPage {
  projects: Project[]
  nextCursor?: string
}

export interface ListProjectsParams {
  status?: ProjectStatus
  areaId?: string
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  overdue?: boolean
  cursor?: string
  limit?: number
}

export interface CreateProjectInput {
  name: string
  description?: string
  dueDate?: string
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
}

export interface UpdateProjectInput {
  expectedVersion: number
  name?: string
  description?: string
  dueDate?: string | null
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
}
