export interface Session {
  userId: string
  username: string
  displayName: string
  authVersion: number
  workspace: {
    id: string
    name: string
    timezone: string
    locale: string
    role: string
  }
}
