import type {
  CreateTicketRequest,
  PagedResponse,
  ProblemDetails,
  Ticket,
  TicketQuery,
  TicketSummary,
  UpdateTicketRequest,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Could not reach the server. Check your connection and try again.'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/tickets${path}`, {
    ...init,
    headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
  })

  if (!response.ok) {
    const problem: ProblemDetails = await response.json().catch(() => ({}))
    throw new ApiError(problem.title ?? `Request failed (${response.status})`, response.status, problem.errors)
  }

  return response.status === 204 ? (undefined as T) : response.json()
}

export const ticketsApi = {
  list(query: TicketQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
    if (query.status) params.set('status', query.status)
    if (query.search) params.set('search', query.search)
    return request<PagedResponse<Ticket>>(`?${params}`, { signal })
  },

  summary(signal?: AbortSignal) {
    return request<TicketSummary>('/summary', { signal })
  },

  create(body: CreateTicketRequest) {
    return request<Ticket>('', { method: 'POST', body: JSON.stringify(body) })
  },

  update(id: number, body: UpdateTicketRequest) {
    return request<Ticket>(`/${id}`, { method: 'PUT', body: JSON.stringify(body) })
  },

  remove(id: number) {
    return request<void>(`/${id}`, { method: 'DELETE' })
  },
}
