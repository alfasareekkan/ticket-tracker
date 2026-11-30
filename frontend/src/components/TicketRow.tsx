import type { Ticket, TicketStatus } from '../api/types'
import { PRIORITY, STATUS, STATUS_KEYS } from '../ticketMeta'
import { formatRelative } from '../utils/formatRelative'
import './TicketRow.css'

interface Props {
  ticket: Ticket
  canEdit: boolean
  busy: boolean
  onStatusChange: (ticket: Ticket, status: TicketStatus) => void
  onDelete: (ticket: Ticket) => void
}

export default function TicketRow({ ticket, canEdit, busy, onStatusChange, onDelete }: Props) {
  const priority = PRIORITY[ticket.priority]

  return (
    <div className="ticket-grid ticket-row">
      <span className="ticket-key">#{ticket.id}</span>

      <div className="ticket-main">
        <div className="ticket-title">{ticket.title}</div>
        {ticket.description && <div className="ticket-description">{ticket.description}</div>}
      </div>

      <div className="ticket-meta">
        {canEdit ? (
          <label className={`status-pill status-${ticket.status}`}>
            <span className="visually-hidden">Status for ticket #{ticket.id}</span>
            <select
              value={ticket.status}
              disabled={busy}
              onChange={(e) => onStatusChange(ticket, e.target.value as TicketStatus)}
            >
              {STATUS_KEYS.map((status) => (
                <option key={status} value={status}>{STATUS[status].label}</option>
              ))}
            </select>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4.5l3 3 3-3" />
            </svg>
          </label>
        ) : (
          <span className={`status-pill status-pill-static status-${ticket.status}`}>{STATUS[ticket.status].label}</span>
        )}

        <span className="ticket-priority">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={priority.color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={priority.iconPath} />
          </svg>
          {priority.label}
        </span>

        <time className="ticket-updated" dateTime={ticket.updatedAt} title={new Date(ticket.updatedAt).toLocaleString()}>
          {formatRelative(ticket.updatedAt)}
        </time>
      </div>

      {canEdit && (
        <button
          type="button"
          className="icon-btn ticket-delete"
          aria-label={`Delete ticket #${ticket.id}`}
          disabled={busy}
          onClick={() => onDelete(ticket)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" />
          </svg>
        </button>
      )}
    </div>
  )
}
