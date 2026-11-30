import { useEffect, useRef, useState, type FormEvent } from 'react'
import { authApi } from '../api/authApi'
import { errorMessage } from '../api/http'
import type { Session } from '../api/types'

interface Props {
  notice?: string
  onClose: () => void
  onSignedIn: (session: Session) => void
}

export default function SignInDialog({ notice, onClose, onSignedIn }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      onSignedIn(await authApi.login(username.trim(), password))
    } catch (err) {
      setError(errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <dialog ref={dialogRef} className="dialog" aria-labelledby="sign-in-title" onClose={onClose}>
      <form className="dialog-form" noValidate onSubmit={handleSubmit}>
        <div className="dialog-header">
          <h2 id="sign-in-title">Sign in</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        {notice && !error && <p className="field-hint">{notice}</p>}
        {error && <div className="alert" role="alert">{error}</div>}

        <div className="field">
          <label className="field-label" htmlFor="sign-in-username">Username</label>
          <input
            id="sign-in-username"
            type="text"
            autoComplete="username"
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="sign-in-password">Password</label>
          <input
            id="sign-in-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
