import type { Ticket } from '../api/types'
import { PRIORITY, STATUS } from '../ticketMeta'
import { formatRelative } from '../utils/formatRelative'
import './TicketRow.css'

interface Props {
  ticket: Ticket
}

export default function TicketRow({ ticket }: Props) {
  const priority = PRIORITY[ticket.priority]

  return (
    <div className="ticket-grid ticket-row">
      <span className="ticket-key">#{ticket.id}</span>

      <div className="ticket-main">
        <div className="ticket-title">{ticket.title}</div>
        {ticket.description && <div className="ticket-description">{ticket.description}</div>}
      </div>

      <div className="ticket-meta">
        <span className={`status-pill status-${ticket.status}`}>{STATUS[ticket.status].label}</span>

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
    </div>
  )
}
