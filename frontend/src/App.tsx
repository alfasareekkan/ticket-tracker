import { useState } from 'react'
import { ticketsApi } from './api/ticketsApi'
import type { TicketQuery, TicketStatus } from './api/types'
import Header from './components/Header'
import Pagination from './components/Pagination'
import TicketList from './components/TicketList'
import TicketToolbar from './components/TicketToolbar'
import { useDebouncedValue } from './hooks/useDebouncedValue'
import { useFetch } from './hooks/useFetch'

const PAGE_SIZE = 10

export default function App() {
  const [status, setStatus] = useState<TicketStatus>()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const debouncedSearch = useDebouncedValue(search.trim(), 300)

  const query: TicketQuery = { status, search: debouncedSearch, page, pageSize: PAGE_SIZE }
  const tickets = useFetch(JSON.stringify([query, refreshKey]), (signal) => ticketsApi.list(query, signal))
  const refresh = () => setRefreshKey((key) => key + 1)

  return (
    <>
      <Header />
      <main className="page">
        <div>
          <h1 className="page-title">Tickets</h1>
          <p className="page-subtitle">Support queue for all customer issues.</p>
        </div>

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
          <TicketList
            tickets={tickets.data?.items}
            loading={tickets.loading}
            error={tickets.error}
            onRetry={refresh}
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
    </>
  )
}
