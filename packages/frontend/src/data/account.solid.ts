/** @jsxImportSource @solidjs/web */
import { revalidate } from '@solidjs/router'
import type { OidcLinkBody, OidcUnlinkBody } from '../generated/models/index.ts'
import * as api from '../generated/fetch.ts'
import { dataAction, dataQuery, sessionSignal } from './session.solid.ts'

export const getConfig = dataQuery('/api/config', (signal) => api.getConfig({ signal }))
export const getAccount = dataQuery('/api/me', (signal) => api.getMe({ signal }))
export const getAdminOidc = dataQuery('/api/admin/oidc', (signal) => api.adminOidc({ signal }))

// Owner proof may contain the current password. Keep it in the request only.
export async function linkOidc(body: OidcLinkBody) {
  const signal = sessionSignal()
  const result = await api.oidcLink(body, { signal })
  if (signal.aborted) throw signal.reason
  return result
}

export async function unlinkOidc(body: OidcUnlinkBody) {
  const signal = sessionSignal()
  const result = await api.oidcUnlink(body, { signal })
  if (signal.aborted) throw signal.reason
  revalidate([getAccount.key, getAdminOidc.key])
  return result
}

export const checkAdminOidc = dataAction(() => api.adminOidcCheck({ body: '{}' }), getAdminOidc.key)
