import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, errorMessage, isUnauthorized } from '../api/http'
import { ticketsApi } from '../api/ticketsApi'
import { triageApi } from '../api/triageApi'
import type { Ticket, TicketPriority, TriageSuggestion } from '../api/types'
import { PRIORITY, PRIORITY_KEYS } from '../ticketMeta'
import './NewTicketDialog.css'

interface Props {
  onClose: () => void
  onCreated: (ticket: Ticket) => void
  onUnauthorized: () => void
}

const MAX_TITLE = 120
const MAX_DESCRIPTION = 2000

function validateTitle(title: string): string | null {
  const trimmed = title.trim()
  if (!trimmed) return 'Title is required.'
  if (trimmed.length > MAX_TITLE) return `Title must be ${MAX_TITLE} characters or fewer.`
  return null
}

// Mounted only while open, so every opening starts with an empty form.
export default function NewTicketDialog({ onClose, onCreated, onUnauthorized }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<TriageSuggestion | null>(null)
  const [suggesting, setSuggesting] = useState(false)
  const [suggestError, setSuggestError] = useState<string | null>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  const titleError = validateTitle(title)
  const showTitleError = submitted && titleError !== null

  // Asks the AI for a priority and summary; the user can still change the priority.
  async function suggest() {
    setSubmitted(true)
    if (titleError) return

    setSuggesting(true)
    setSuggestError(null)
    try {
      const result = await triageApi.suggest(title.trim(), description.trim())
      setSuggestion(result)
      setPriority(result.priority)
    } catch (error) {
      if (isUnauthorized(error)) {
        onUnauthorized()
        return
      }
      setSuggestError(errorMessage(error))
    } finally {
      setSuggesting(false)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitted(true)
    if (titleError) return

    setSaving(true)
    setServerError(null)
    try {
      const ticket = await ticketsApi.create({
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
      })
      onCreated(ticket)
    } catch (error) {
      if (isUnauthorized(error)) {
        onUnauthorized()
        return
      }
      const fieldError = error instanceof ApiError ? error.errors.Title?.[0] : undefined
      setServerError(fieldError ?? errorMessage(error))
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialogRef} className="dialog" aria-labelledby="new-ticket-title" onClose={onClose}>
      <form className="dialog-form" noValidate onSubmit={handleSubmit}>
        <div className="dialog-header">
          <h2 id="new-ticket-title">New ticket</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        {serverError && <div className="alert" role="alert">{serverError}</div>}

        <div className="field">
          <label className="field-label" htmlFor="ticket-title">
            Title
            <span className={title.length > MAX_TITLE ? 'field-count is-over' : 'field-count'}>
              {title.length}/{MAX_TITLE}
            </span>
          </label>
          <input
            id="ticket-title"
            type="text"
            autoFocus
            placeholder="Short summary of the issue"
            value={title}
            aria-invalid={showTitleError}
            aria-describedby={showTitleError ? 'ticket-title-error' : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
          {showTitleError && <span id="ticket-title-error" className="field-error">{titleError}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="ticket-description">
            <span>Description <span className="field-hint">(optional)</span></span>
          </label>
          <textarea
            id="ticket-description"
            rows={4}
            maxLength={MAX_DESCRIPTION}
            placeholder="Steps, links, customer details"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="ai-suggest">
          <button type="button" className="btn ai-suggest-btn" disabled={suggesting} onClick={suggest}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z" />
            </svg>
            {suggesting ? 'Thinking…' : 'Suggest priority with AI'}
          </button>
          <div aria-live="polite">
            {suggestion && (
              <p className="ai-suggest-result">
                <strong>Suggested {PRIORITY[suggestion.priority].label.toLowerCase()} priority.</strong> {suggestion.summary}
              </p>
            )}
            {suggestError && <p className="field-error">{suggestError}</p>}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="ticket-priority">Priority</label>
          <select
            id="ticket-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
          >
            {PRIORITY_KEYS.map((key) => (
              <option key={key} value={key}>{PRIORITY[key].label}</option>
            ))}
          </select>
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create ticket'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
