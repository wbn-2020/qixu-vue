export interface LearningTopic {
  id: string
  name: string
  description?: string
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED'
  mastery: number
  targetDate?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface LearningSession {
  id: string
  topicId: string
  taskId?: string
  startedAt: string
  endedAt?: string
  durationMinutes: number
  sessionType: 'STUDY' | 'REVIEW' | 'PROJECT'
  notes?: string
  status: 'RUNNING' | 'COMPLETED' | 'CANCELLED'
  version: number
}

export interface LearningAiResponse {
  topicId: string
  sessionId?: string
  mode: 'ADVICE' | 'QUESTION'
  content?: string
  aiStatus: 'SUCCESS' | 'FAILED'
  provider?: string
  model?: string
  message?: string
}

export interface PracticeQuestion {
  id: string
  topicId?: string
  sourceResourceId?: string
  questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'SHORT_ANSWER' | 'CODING'
  prompt: string
  answer?: string
  explanation?: string
  difficulty: 'EASY' | 'MEDIUM' | 'HARD'
  status: 'ACTIVE'
  version: number
}

export interface PracticeAttempt {
  id: string
  questionId: string
  taskId?: string
  answerText?: string
  correct?: boolean
  score?: number
  startedAt: string
  answeredAt?: string
  notes?: string
}

export interface CareerTarget {
  id: string
  company?: string
  role: string
  title: string
  status: 'RESEARCHING' | 'APPLIED' | 'INTERVIEWING' | 'OFFERED' | 'CLOSED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  dueDate?: string
  sourceUrl?: string
  notes?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface CareerApplication {
  id: string
  targetId: string
  company?: string
  role: string
  status: 'SAVED' | 'SUBMITTED' | 'SCREENING' | 'INTERVIEW' | 'REJECTED' | 'ACCEPTED' | 'WITHDRAWN'
  appliedAt?: string
  nextActionAt?: string
  sourceUrl?: string
  notes?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface ResumeVersion {
  id: string
  name: string
  fileId?: string
  summary?: string
  status: 'DRAFT' | 'ACTIVE'
  createdAt: string
  updatedAt: string
  version: number
}

export type InterviewStyle = 'FRIENDLY' | 'TECHNICAL' | 'PRESSURE' | 'HIRING_MANAGER' | 'SYSTEM_DESIGN'

export interface InterviewSession {
  id: string
  targetId?: string
  style: InterviewStyle
  status: 'PLANNED' | 'RUNNING' | 'COMPLETED' | 'CANCELLED'
  startedAt?: string
  endedAt?: string
  overallScore?: number
  transcriptJson?: string
  feedback?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface InterviewAiStartResponse {
  session: InterviewSession
  question?: string
  aiStatus: 'SUCCESS' | 'FAILED'
  provider?: string
  model?: string
  message?: string
}

export interface InterviewAiAnswerResponse {
  session: InterviewSession
  answer: string
  nextQuestion?: string
  feedback?: string
  score?: number
  answerRecorded: boolean
  aiStatus: 'SUCCESS' | 'FAILED'
  provider?: string
  model?: string
  message?: string
}

export interface LifeItem {
  id: string
  itemType: 'TASK' | 'HABIT' | 'HEALTH' | 'FAMILY' | 'ERRAND'
  title: string
  status: 'OPEN' | 'DONE' | 'PAUSED'
  dueAt?: string
  recurrenceRule?: string
  notes?: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface LifeLog {
  id?: string
  itemId: string
  logDate: string
  value?: number
  completed: boolean
  note?: string
  createdAt?: string
}

export interface InvestmentWatch {
  id: string
  symbol?: string
  name: string
  market?: string
  status: 'WATCHING' | 'RESEARCHING' | 'PAUSED' | 'CLOSED'
  thesis?: string
  riskNotes?: string
  nextReviewDate?: string
  researchOnly: true
  createdAt: string
  updatedAt: string
  version: number
}

export interface InvestmentReview {
  id: string
  watchId: string
  reviewDate: string
  conclusion: string
  evidenceResourceId?: string
  confidence?: number
  nextAction?: string
  createdAt: string
  updatedAt: string
  version: number
}
