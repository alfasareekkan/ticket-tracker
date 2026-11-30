import { request } from './http'
import type {
  CreateTicketRequest,
  PagedResponse,
  Ticket,
  TicketQuery,
  TicketSummary,
  UpdateTicketRequest,
} from './types'

export const ticketsApi = {
  list(query: TicketQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
    if (query.status) params.set('status', query.status)
    if (query.search) params.set('search', query.search)
    return request<PagedResponse<Ticket>>(`/tickets?${params}`, { signal })
  },

  summary(signal?: AbortSignal) {
    return request<TicketSummary>('/tickets/summary', { signal })
  },

  create(body: CreateTicketRequest) {
    return request<Ticket>('/tickets', { method: 'POST', body: JSON.stringify(body) })
  },

  update(id: number, body: UpdateTicketRequest) {
    return request<Ticket>(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify(body) })
  },

  remove(id: number) {
    return request<void>(`/tickets/${id}`, { method: 'DELETE' })
  },
}
