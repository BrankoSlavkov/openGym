/** @jsxImportSource @solidjs/web */
import type {
  AdminAudit200,
  AdminInvites200,
  AdminPasswordReset200,
  AdminRecoveryCode200,
  AdminUsers200,
  Invite,
} from '../generated/models/index.ts'
import { api } from '../lib/api.ts'
import type { GymsAnswer, UserDetailAnswer } from '../views/admin/types.ts'
import { dataAction, dataQuery, sessionSignal } from './session.solid.ts'

export const getAdminUsers = dataQuery('/api/admin/users', (signal) =>
  api<AdminUsers200 | null>('/api/admin/users', { signal }),
)
export const getAdminInvites = dataQuery('/api/admin/invites', (signal) =>
  api<AdminInvites200>('/api/admin/invites', { signal }),
)
export const getAdminGyms = dataQuery('/api/admin/gyms', (signal) => api<GymsAnswer>('/api/admin/gyms', { signal }))
export const getAdminAudit = dataQuery('/api/admin/audit', (signal, cat: string, before?: number | null) =>
  api<AdminAudit200>('/api/admin/audit?limit=50&cat=' + cat + (before ? '&before=' + before : ''), { signal }),
)

/** An explicit, audited view. Keep the answer in the sheet, outside the router cache. */
export async function getAdminUser(id: string, signal: AbortSignal) {
  const account = sessionSignal()
  const answer = await api<UserDetailAnswer>('/api/admin/user?id=' + encodeURIComponent(id), { signal })
  if (account.aborted) throw account.reason
  return answer
}

export async function adminPost<T>(path: string, body: object = {}, timeout?: number) {
  const account = sessionSignal()
  const result = await api<T>(path, {
    method: 'POST',
    body: JSON.stringify(body),
    ...(timeout === undefined ? {} : { timeout }),
  })
  if (account.aborted) throw account.reason
  return result
}

const post = <Body extends object, Result = unknown>(path: string, key: string) =>
  dataAction((body: Body) => adminPost<Result>(path, body), key)

type Target = { id: string }
export const deleteAdminUser = post<Target>('/api/admin/user/delete', getAdminUsers.key)
export const disableAdminUser = post<Target & { disabled: boolean }>('/api/admin/user/disable', getAdminUsers.key)
export const setAdminRole = post<Target & { admin: boolean }>('/api/admin/user/role', getAdminUsers.key)
export const transferAdminOwner = post<Target>('/api/admin/owner', getAdminUsers.key)
export const setAdminTrainer = post<Target & { free: boolean }>('/api/admin/user/trainer', getAdminUsers.key)
export const clearAdminAudit = dataAction(() => adminPost('/api/admin/audit/clear'), getAdminAudit.key)
export const addAdminInvite = dataAction(
  () => adminPost<{ invite: Invite }>('/api/admin/invites/new'),
  getAdminInvites.key,
)
export const revokeAdminInvite = post<{ code: string }>('/api/admin/invites/revoke', getAdminInvites.key)
export const addAdminGym = post<{ name: string; contact: string }>('/api/admin/gyms/new', getAdminGyms.key)
export const updateAdminGym = post<Target & { disabled: boolean }>('/api/admin/gyms/update', getAdminGyms.key)
export const setAdminGymStaff = post<{ gymId: string; userId: string; role: string; on?: boolean }>(
  '/api/admin/gyms/staff',
  getAdminGyms.key,
)

// The returned codes are single-use. Only the sheet that displays the result holds them.
export const resetAdminPassword = (body: Target) =>
  adminPost<AdminPasswordReset200>('/api/admin/user/password-reset', body)
export const createAdminRecoveryCode = (body: Target) =>
  adminPost<AdminRecoveryCode200>('/api/admin/user/recovery', body)
