import { apiRequest, clearSessionTokens } from '@/api/client'
import type { Session } from '@/types/auth'

export function getCsrf() {
  return apiRequest<{ headerName: string; parameterName: string; token: string }>('/auth/csrf')
}

export function login(username: string, password: string) {
  return apiRequest<Session>('/auth/login', {
    method: 'POST',
    body: { username, password },
  })
}

export function getSession() {
  return apiRequest<Session>('/auth/me')
}

export async function logout() {
  try {
    await apiRequest<void>('/auth/logout', { method: 'POST' })
  } finally {
    clearSessionTokens()
  }
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await apiRequest<void>('/auth/password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })
  clearSessionTokens()
}
