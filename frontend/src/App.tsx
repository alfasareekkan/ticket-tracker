import Header from './components/Header'

export default function App() {
  return (
    <>
      <Header />
      <main className="page">
        <div>
          <h1 className="page-title">Tickets</h1>
          <p className="page-subtitle">Support queue for all customer issues.</p>
        </div>
      </main>
    </>
  )
}
