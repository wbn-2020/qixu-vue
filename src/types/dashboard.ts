export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'WAITING' | 'DONE' | 'CANCELLED'
export type FocusStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'

export interface TodayTask {
  id: string
  projectId?: string
  projectName?: string
  title: string
  status: TaskStatus
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  plannedDate?: string
  dueAt?: string
  focus: boolean
  version: number
}

export interface TodayInboxItem {
  id: string
  title?: string
  content?: string
  type: string
  createdAt: string
}

export interface TodayCalendarEvent {
  id: string
  title: string
  startAt: string
  endAt: string
  allDay: boolean
}

export interface TodayProject {
  id: string
  name: string
  status: string
  completedTasks: number
  totalTasks: number
}

export interface ActiveFocusSession {
  id: string
  taskId?: string
  status: FocusStatus
  mode: 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK'
  targetSeconds: number
  elapsedSeconds: number
  startedAt: string
  pausedAt?: string
  updatedAt?: string
  version: number
}

export interface TodayDashboard {
  date: string
  timezone: string
  taskSummary: {
    total: number
    completed: number
  }
  tasks: TodayTask[]
  focusTask?: TodayTask
  activeFocusSession?: ActiveFocusSession
  focusSeconds: number
  inboxPendingCount: number
  recentInbox: TodayInboxItem[]
  calendarEvents: TodayCalendarEvent[]
  projects: TodayProject[]
  reviewStatus: 'MISSING' | 'DRAFT' | 'COMPLETED'
}
