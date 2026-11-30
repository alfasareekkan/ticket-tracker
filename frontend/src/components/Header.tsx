import './Header.css'

interface Props {
  onNewTicket: () => void
}

export default function Header({ onNewTicket }: Props) {
  return (
    <header className="header">
      <div className="header-brand">
        <span className="header-logo">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" />
          </svg>
        </span>
        Ticket Tracker
      </div>
      <button type="button" className="btn btn-primary" onClick={onNewTicket}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M8 3v10M3 8h10" />
        </svg>
        New ticket
      </button>
    </header>
  )
}
