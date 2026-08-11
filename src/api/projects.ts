import { apiRequest } from '@/api/client'
import type {
  CreateProjectInput,
  ListProjectsParams,
  Project,
  ProjectPage,
  UpdateProjectInput,
} from '@/types/projects'

export function listProjects(params: ListProjectsParams = {}, signal?: AbortSignal) {
  return apiRequest<{ items: Project[]; nextCursor?: string }>('/projects', {
    method: 'GET',
    query: { ...params },
    signal,
  }).then((page): ProjectPage => ({
    projects: page.items,
    nextCursor: page.nextCursor,
  }))
}

export function createProject(input: CreateProjectInput) {
  return apiRequest<Project>('/projects', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function updateProject(projectId: string, input: UpdateProjectInput) {
  return apiRequest<Project>(`/projects/${projectId}`, {
    method: 'PATCH',
    body: input,
    idempotent: true,
  })
}

export function transitionProject(projectId: string, toStatus: Project['status'], expectedVersion: number) {
  return apiRequest<Project>(`/projects/${projectId}/transition`, {
    method: 'POST',
    body: {
      toStatus,
      expectedVersion,
      confirm: toStatus === 'ACTIVE',
    },
    idempotent: true,
  })
}
