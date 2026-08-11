export interface ThemeConfig {
  primary: string
  accent: string
  sidebar: string
  workspace: string
  panel: string
  opacity: number
  radius: number
  density: 'compact' | 'comfortable' | 'relaxed'
}

export interface ThemeRecord {
  id: string
  name: string
  builtin: boolean
  config: ThemeConfig
  wallpaperFileId?: string
  status: 'ACTIVE' | 'ARCHIVED'
  applied: boolean
  createdAt: string
  updatedAt: string
  archivedAt?: string
  version: number
}

export interface ThemePage {
  themes: ThemeRecord[]
  nextCursor?: string
}

export interface ThemeInput {
  name: string
  config: ThemeConfig
  wallpaperFileId?: string
}

export interface LayoutSettings {
  density: ThemeConfig['density']
  sidebarCollapsed: boolean
  version: number
  updatedAt?: string
}
