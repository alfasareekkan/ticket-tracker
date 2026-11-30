import type { Session } from './types'

const STORAGE_KEY = 'ticket-tracker.session'

// Returns the saved session, or null when there is none or it has expired.
export function loadSession(): Session | null {
  try {
    const session: Session | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (session && new Date(session.expiresAt) > new Date()) return session
  } catch {
    // Unreadable storage counts as signed out.
  }
  clearSession()
  return null
}

export function saveSession(session: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY)
}
