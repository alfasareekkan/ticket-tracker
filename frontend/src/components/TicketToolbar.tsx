import type { TicketStatus } from '../api/types'
import { STATUS, STATUS_KEYS } from '../ticketMeta'
import './TicketToolbar.css'

interface Props {
  search: string
  status?: TicketStatus
  onSearchChange: (search: string) => void
  onStatusChange: (status?: TicketStatus) => void
}

const FILTERS = [
  { value: undefined, label: 'All' },
  ...STATUS_KEYS.map((value) => ({ value, label: STATUS[value].label })),
]

export default function TicketToolbar({ search, status, onSearchChange, onStatusChange }: Props) {
  return (
    <div className="toolbar">
      <label className="toolbar-search">
        <span className="visually-hidden">Search by title</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5L14 14" />
        </svg>
        <input
          type="search"
          placeholder="Search by title"
          maxLength={120}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </label>

      <div className="toolbar-filters" role="group" aria-label="Filter by status">
        {FILTERS.map((filter) => (
          <button
            key={filter.label}
            type="button"
            aria-pressed={status === filter.value}
            onClick={() => onStatusChange(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  )
}
