import './Pagination.css'

interface Props {
  page: number
  pageSize: number
  totalCount: number
  onPageChange: (page: number) => void
}

export default function Pagination({ page, pageSize, totalCount, onPageChange }: Props) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const from = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, totalCount)

  return (
    <nav className="pagination" aria-label="Pagination">
      <span>{totalCount === 0 ? 'No tickets' : `${from}–${to} of ${totalCount} tickets`}</span>
      <div className="pagination-buttons">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </button>
        <button type="button" className="btn" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
        </button>
      </div>
    </nav>
  )
}
