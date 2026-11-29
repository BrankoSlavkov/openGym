/** @jsxImportSource @solidjs/web */
import { api } from '../lib/api.ts'
import type { CoachAdmin, ConnectAnswer, FoundServer, TestResult } from '../views/admin-coach/types.ts'
import { getConfig } from './account.solid.ts'
import { adminPost } from './admin.solid.ts'
import { dataAction, dataQuery } from './session.solid.ts'

export const getCoachAdmin = dataQuery('/api/admin/coach', (signal) => api<CoachAdmin>('/api/admin/coach', { signal }))
const status = [getCoachAdmin.key, getConfig.key]
export const updateCoachConfig = dataAction(
  (body: Record<string, unknown>) => adminPost('/api/admin/coach/config', body),
  ...status,
)
export const disconnectCoach = dataAction(
  (body: { provider?: string }) => adminPost('/api/admin/coach/disconnect', body),
  ...status,
)
export const discoverCoachServers = dataAction(() => adminPost<{ found?: FoundServer[] }>('/api/admin/coach/discover'))
export const listCoachModels = dataAction(() =>
  adminPost<{ ok?: boolean; models?: string[]; error?: string }>('/api/admin/coach/models'),
)
// The provider has up to 90 seconds on the server, longer than the default client timeout.
export const testCoach = dataAction(() => adminPost<TestResult>('/api/admin/coach/test', {}, 150000), ...status)

// Send credentials directly. They stay out of action arguments and the router cache.
export const connectCoach = (body: { type: 'apikey' | 'cli-token'; token: string; account?: string }) =>
  adminPost<ConnectAnswer>('/api/admin/coach/connect', body)
export const startCoachChatGpt = () => adminPost<{ url?: string }>('/api/admin/coach/chatgpt/start')
export const finishCoachChatGpt = (body: { callback: string }) =>
  adminPost<{ account?: string }>('/api/admin/coach/chatgpt/finish', body)
