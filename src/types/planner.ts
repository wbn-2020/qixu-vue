export interface PlannerEvent {
  id: string
  title: string
  startAt: string
  endAt: string
  allDay: boolean
  timezone: string
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'ARCHIVED'
  version: number
}

export interface PlannerRange {
  events: PlannerEvent[]
}

export interface ListPlannerEventsParams {
  from: string
  to: string
}

export interface CreatePlannerEventInput {
  title: string
  startAt: string
  endAt: string
  allDay: boolean
  timezone: string
}

export interface UpdatePlannerEventInput {
  expectedVersion: number
  title?: string
  startAt?: string
  endAt?: string
  allDay?: boolean
}
