export type TicketStatus = 'open' | 'in_progress' | 'closed'

export type TicketPriority = 'low' | 'medium' | 'high'

export interface Ticket {
  id: number
  title: string
  description: string | null
  status: TicketStatus
  priority: TicketPriority
  createdAt: string
  updatedAt: string
}

export interface PagedResponse<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}

export interface TicketSummary {
  total: number
  byStatus: Record<TicketStatus, number>
  byPriority: Record<TicketPriority, number>
}

export interface TicketQuery {
  status?: TicketStatus
  search?: string
  page: number
  pageSize: number
}

export interface CreateTicketRequest {
  title: string
  description?: string
  priority: TicketPriority
}

export interface UpdateTicketRequest {
  title: string
  description: string | null
  status: TicketStatus
  priority: TicketPriority
}

export interface TriageSuggestion {
  priority: TicketPriority
  summary: string
}

export interface Session {
  token: string
  username: string
  expiresAt: string
}

export interface ProblemDetails {
  title?: string
  status?: number
  errors?: Record<string, string[]>
}
