import type { Ticket, TicketStatus } from '../api/types'
import TicketRow from './TicketRow'
import './TicketList.css'

interface Props {
  tickets: Ticket[] | undefined
  loading: boolean
  error: string | null
  canEdit: boolean
  busyTicketId: number | null
  onRetry: () => void
  onStatusChange: (ticket: Ticket, status: TicketStatus) => void
  onDelete: (ticket: Ticket) => void
}

const SKELETON_ROWS = 5

export default function TicketList(props: Props) {
  return (
    <div className="ticket-list" aria-busy={props.loading}>
      <div className="ticket-grid ticket-list-head">
        <span>ID</span>
        <span>Title</span>
        <span>Status</span>
        <span>Priority</span>
        <span>Updated</span>
        <span />
      </div>
      <TicketListBody {...props} />
    </div>
  )
}

function TicketListBody({ tickets, loading, error, canEdit, busyTicketId, onRetry, onStatusChange, onDelete }: Props) {
  if (error) {
    return (
      <div className="alert card-alert" role="alert">
        <span>Couldn't load tickets. {error}</span>
        <button type="button" className="btn" onClick={onRetry}>Retry</button>
      </div>
    )
  }

  if (!tickets) {
    return Array.from({ length: SKELETON_ROWS }, (_, i) => (
      <div key={i} className="ticket-grid ticket-skeleton-row">
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
      </div>
    ))
  }

  if (tickets.length === 0) {
    return (
      <div className="ticket-list-empty">
        <strong>No tickets found</strong>
        <span>Try a different search or status, or create a new ticket.</span>
      </div>
    )
  }

  return (
    <div className={loading ? 'ticket-list-rows is-refreshing' : 'ticket-list-rows'}>
      {tickets.map((ticket) => (
        <TicketRow
          key={ticket.id}
          ticket={ticket}
          canEdit={canEdit}
          busy={busyTicketId === ticket.id}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
        />
      ))}
    </div>
  )
}
