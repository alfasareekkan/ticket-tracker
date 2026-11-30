import { useState } from 'react'
import { errorMessage, isUnauthorized } from './api/http'
import { clearSession, loadSession, saveSession } from './api/session'
import { ticketsApi } from './api/ticketsApi'
import type { Session, Ticket, TicketQuery, TicketStatus } from './api/types'
import Header from './components/Header'
import NewTicketDialog from './components/NewTicketDialog'
import Pagination from './components/Pagination'
import SignInDialog from './components/SignInDialog'
import SummaryPanel from './components/SummaryPanel'
import TicketList from './components/TicketList'
import TicketToolbar from './components/TicketToolbar'
import { useDebouncedValue } from './hooks/useDebouncedValue'
import { useFetch } from './hooks/useFetch'

const PAGE_SIZE = 10
const SESSION_EXPIRED = 'Your session has expired. Sign in again to make changes.'

export default function App() {
  const [status, setStatus] = useState<TicketStatus>()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [busyTicketId, setBusyTicketId] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [session, setSession] = useState(loadSession)
  const [signIn, setSignIn] = useState<{ notice?: string } | null>(null)
  const debouncedSearch = useDebouncedValue(search.trim(), 300)

  const query: TicketQuery = { status, search: debouncedSearch, page, pageSize: PAGE_SIZE }
  const tickets = useFetch(JSON.stringify([query, refreshKey]), (signal) => ticketsApi.list(query, signal))
  const refresh = () => setRefreshKey((key) => key + 1)

  function handleSignedIn(newSession: Session) {
    saveSession(newSession)
    setSession(newSession)
    setSignIn(null)
  }

  function signOut() {
    clearSession()
    setSession(null)
    setCreating(false)
  }

  // The token expired or was rejected: sign out and ask the user to sign in again.
  function handleUnauthorized() {
    signOut()
    setSignIn({ notice: SESSION_EXPIRED })
  }

  // Runs a change against one ticket, then refetches so the list matches the server
  // (also undoing any optimistic update if the request failed).
  async function runTicketAction(ticketId: number, action: () => Promise<unknown>) {
    setBusyTicketId(ticketId)
    setActionError(null)
    try {
      await action()
    } catch (e) {
      if (isUnauthorized(e)) handleUnauthorized()
      else setActionError(errorMessage(e))
    } finally {
      setBusyTicketId(null)
      refresh()
    }
  }

  function changeStatus(ticket: Ticket, newStatus: TicketStatus) {
    tickets.mutate((data) => ({
      ...data,
      items: data.items.map((t) => (t.id === ticket.id ? { ...t, status: newStatus } : t)),
    }))
    runTicketAction(ticket.id, () =>
      ticketsApi.update(ticket.id, {
        title: ticket.title,
        description: ticket.description,
        status: newStatus,
        priority: ticket.priority,
      }))
  }

  function deleteTicket(ticket: Ticket) {
    if (!window.confirm(`Delete ticket #${ticket.id} "${ticket.title}"?`)) return
    const wasLastOnPage = tickets.data?.items.length === 1 && page > 1

    runTicketAction(ticket.id, async () => {
      await ticketsApi.remove(ticket.id)
      if (wasLastOnPage) setPage(page - 1)
    })
  }

  // Clear filters so the new ticket is visible at the top of the first page.
  function handleCreated() {
    setCreating(false)
    setStatus(undefined)
    setSearch('')
    setPage(1)
    refresh()
  }

  return (
    <>
      <Header
        username={session?.username ?? null}
        onNewTicket={() => setCreating(true)}
        onSignIn={() => setSignIn({})}
        onSignOut={signOut}
      />
      <main className="page">
        <div>
          <h1 className="page-title">Tickets</h1>
          <p className="page-subtitle">Support queue for all customer issues.</p>
        </div>

        <SummaryPanel refreshKey={refreshKey} />

        <section className="card" aria-label="Tickets">
          <TicketToolbar
            search={search}
            status={status}
            onSearchChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            onStatusChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
          />
          {actionError && (
            <div className="alert card-alert" role="alert">
              <span>{actionError}</span>
              <button type="button" className="btn" onClick={() => setActionError(null)}>Dismiss</button>
            </div>
          )}
          <TicketList
            tickets={tickets.data?.items}
            loading={tickets.loading}
            error={tickets.error}
            canEdit={session !== null}
            busyTicketId={busyTicketId}
            onRetry={refresh}
            onStatusChange={changeStatus}
            onDelete={deleteTicket}
          />
          {tickets.data && (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              totalCount={tickets.data.totalCount}
              onPageChange={setPage}
            />
          )}
        </section>
      </main>

      {creating && (
        <NewTicketDialog
          onClose={() => setCreating(false)}
          onCreated={handleCreated}
          onUnauthorized={handleUnauthorized}
        />
      )}
      {signIn && <SignInDialog notice={signIn.notice} onClose={() => setSignIn(null)} onSignedIn={handleSignedIn} />}
    </>
  )
}
