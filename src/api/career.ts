import { apiRequest } from '@/api/client'
import type { CareerApplication, CareerTarget, ResumeVersion } from '@/types/growth'

export function listCareerTargets(signal?: AbortSignal) {
  return apiRequest<CareerTarget[]>('/career/targets', { method: 'GET', signal })
}

export function createCareerTarget(input: {
  company?: string
  role: string
  title: string
  priority: string
  dueDate?: string
  sourceUrl?: string
  notes?: string
}) {
  return apiRequest<CareerTarget>('/career/targets', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listCareerApplications(signal?: AbortSignal) {
  return apiRequest<CareerApplication[]>('/career/applications', { method: 'GET', signal })
}

export function createCareerApplication(input: {
  targetId: string
  company?: string
  role: string
  status?: string
  appliedAt?: string
  nextActionAt?: string
  sourceUrl?: string
  notes?: string
}) {
  return apiRequest<CareerApplication>('/career/applications', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function listResumeVersions(signal?: AbortSignal) {
  return apiRequest<ResumeVersion[]>('/career/resumes', { method: 'GET', signal })
}

export function createResumeVersion(input: { name: string; fileId?: string; summary?: string; status?: string }) {
  return apiRequest<ResumeVersion>('/career/resumes', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}
