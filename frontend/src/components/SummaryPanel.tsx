import { ticketsApi } from '../api/ticketsApi'
import { useFetch } from '../hooks/useFetch'
import { PRIORITY, PRIORITY_KEYS, STATUS, STATUS_KEYS } from '../ticketMeta'
import './SummaryPanel.css'

interface Props {
  refreshKey: number
}

export default function SummaryPanel({ refreshKey }: Props) {
  const summary = useFetch(`summary-${refreshKey}`, (signal) => ticketsApi.summary(signal))
  const data = summary.data

  if (summary.error && !data) {
    return (
      <section className="card summary" aria-label="Summary">
        <div className="alert summary-alert" role="alert">Couldn't load the summary. {summary.error}</div>
      </section>
    )
  }

  const stats = [
    { label: 'Total', value: data?.total, color: 'var(--text)' },
    ...STATUS_KEYS.map((key) => ({ label: STATUS[key].label, value: data?.byStatus[key], color: STATUS[key].color })),
  ]
  const priorities = PRIORITY_KEYS.map((key) => ({ ...PRIORITY[key], value: data?.byPriority[key] ?? 0 }))
  const total = data?.total ?? 0

  return (
    <section className="card summary" aria-label="Summary" aria-busy={summary.loading}>
      <div className="summary-stats">
        {stats.map((stat) => (
          <div key={stat.label}>
            <div className="summary-label">
              <span className="summary-dot" style={{ background: stat.color }} />
              {stat.label}
            </div>
            <div className="summary-value">{stat.value ?? '–'}</div>
          </div>
        ))}
      </div>

      <div className="summary-priority">
        <span className="summary-label">By priority</span>
        <div
          className="summary-bar"
          role="img"
          aria-label={priorities.map((p) => `${p.label}: ${p.value}`).join(', ')}
        >
          {priorities.map((p) => (
            <span key={p.label} style={{ width: `${total ? (p.value / total) * 100 : 0}%`, background: p.barColor }} />
          ))}
        </div>
        <div className="summary-legend">
          {priorities.map((p) => (
            <span key={p.label}>
              <span className="summary-dot is-square" style={{ background: p.barColor }} />
              {p.label} <strong>{data ? p.value : '–'}</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
