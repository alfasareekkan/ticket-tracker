import './Header.css'

interface Props {
  username: string | null
  onNewTicket: () => void
  onSignIn: () => void
  onSignOut: () => void
}

export default function Header({ username, onNewTicket, onSignIn, onSignOut }: Props) {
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

      {username ? (
        <div className="header-actions">
          <span className="header-user" title={`Signed in as ${username}`}>{username}</span>
          <button type="button" className="btn" onClick={onSignOut}>Sign out</button>
          <button type="button" className="btn btn-primary" onClick={onNewTicket}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <path d="M8 3v10M3 8h10" />
            </svg>
            New ticket
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary" onClick={onSignIn}>Sign in</button>
      )}
    </header>
  )
}
