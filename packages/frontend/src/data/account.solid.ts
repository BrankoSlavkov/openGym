/** @jsxImportSource @solidjs/web */
import * as api from '../generated/fetch.ts'
import { dataAction, dataQuery } from './session.solid.ts'

export const getConfig = dataQuery('/api/config', (signal) => api.getConfig({ signal }))
export const getAccount = dataQuery('/api/me', (signal) => api.getMe({ signal }))
export const getAdminOidc = dataQuery('/api/admin/oidc', (signal) => api.adminOidc({ signal }))

// Linking starts by issuing a ticket. The provider callback completes the link.
export const linkOidc = dataAction(api.oidcLink)
export const unlinkOidc = dataAction(api.oidcUnlink, getAccount.key, getAdminOidc.key)
export const checkAdminOidc = dataAction(() => api.adminOidcCheck({ body: '{}' }), getAdminOidc.key)
