import type { TicketPriority, TicketStatus } from './api/types'

export const STATUS: Record<TicketStatus, { label: string; color: string }> = {
  open: { label: 'Open', color: '#98a2b3' },
  in_progress: { label: 'In progress', color: '#3b6ff0' },
  closed: { label: 'Closed', color: '#2f9e5b' },
}

export const PRIORITY: Record<TicketPriority, { label: string; color: string; barColor: string; iconPath: string }> = {
  high: { label: 'High', color: '#c2410c', barColor: '#e8590c', iconPath: 'M4 8l4-4 4 4M4 12l4-4 4 4' },
  medium: { label: 'Medium', color: '#3d4654', barColor: '#4c6ef5', iconPath: 'M3.5 6.5h9M3.5 9.5h9' },
  low: { label: 'Low', color: '#5e6673', barColor: '#c4cad4', iconPath: 'M4 6l4 4 4-4' },
}

export const STATUS_KEYS = Object.keys(STATUS) as TicketStatus[]

export const PRIORITY_KEYS = Object.keys(PRIORITY) as TicketPriority[]
