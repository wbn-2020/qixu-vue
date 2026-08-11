import { apiRequest } from '@/api/client'
import type { LayoutSettings, ThemeInput, ThemePage, ThemeRecord } from '@/types/themes'

export function listThemes(signal?: AbortSignal) {
  return apiRequest<{ items: ThemeRecord[]; nextCursor?: string }>('/themes', {
    method: 'GET',
    query: { limit: 50 },
    signal,
  }).then((page): ThemePage => ({ themes: page.items, nextCursor: page.nextCursor }))
}

export function createTheme(input: ThemeInput) {
  return apiRequest<ThemeRecord>('/themes', {
    method: 'POST',
    body: input,
    idempotent: true,
  })
}

export function applyTheme(theme: ThemeRecord) {
  return apiRequest<ThemeRecord>(`/themes/${theme.id}/apply`, {
    method: 'POST',
    body: { expectedVersion: theme.version },
    idempotent: true,
  })
}

export function getLayoutSettings(signal?: AbortSignal) {
  return apiRequest<LayoutSettings>('/settings/layout', { method: 'GET', signal })
}

export function updateLayoutSettings(input: LayoutSettings) {
  return apiRequest<LayoutSettings>('/settings/layout', {
    method: 'PUT',
    body: {
      expectedVersion: input.version,
      density: input.density,
      sidebarCollapsed: input.sidebarCollapsed,
    },
    idempotent: true,
  })
}
