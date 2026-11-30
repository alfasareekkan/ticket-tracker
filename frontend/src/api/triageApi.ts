import { request } from './http'
import type { TriageSuggestion } from './types'

export const triageApi = {
  suggest(title: string, description: string) {
    return request<TriageSuggestion>('/triage', { method: 'POST', body: JSON.stringify({ title, description }) })
  },
}
