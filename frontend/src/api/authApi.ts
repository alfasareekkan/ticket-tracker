import { request } from './http'
import type { Session } from './types'

export const authApi = {
  login(username: string, password: string) {
    return request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  },
}
