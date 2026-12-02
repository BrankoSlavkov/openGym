/** @jsxImportSource @solidjs/web */
// Settings → Account's requests: the passkeys, the password, the sign-in e-mail and the code for another
// device (migration-plan.md, D1). None of them goes through the router cache: a proof (a password, a
// passkey assertion) and a one-time code live only in the request and its answer.
//
// Each request belongs to the account its screen or sheet was opened for (`AccountScope`, captured
// with `accountScope()` when it opens). Once another account signs in, or this one out and back in,
// nothing more is sent for the old one, a request still on its way is called off, and an answer
// that arrives anyway is never handed on: it throws the scope's AbortError, which the sheets treat
// like a prompt the person closed.
import * as api from '../generated/fetch.ts'
import type {
  CreateDeviceLink200,
  DeviceLinkOptions200,
  DeviceLinkVerifyBody,
  GetAccountPassword200,
  OwnerProof,
  PasskeyList,
} from '../generated/models/index.ts'
import { sessionSignal } from './session.solid.ts'

/** What a proved change sends besides its own fields: the passkey, the current password or a fresh provider sign-in. */
export type OwnerProofBody = { cid?: string; credential?: unknown; current?: string; provider?: true }

/** The account a screen or sheet was opened for: aborted once it is no longer the one signed in. */
export type AccountScope = AbortSignal
export const accountScope = (): AccountScope => sessionSignal()

/** Sends only while `scope` is current, and hands the answer on only if it still is. */
export async function forAccount<T>(scope: AccountScope, send: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (scope.aborted) throw scope.reason
  const result = await send(scope)
  if (scope.aborted) throw scope.reason
  return result
}

// The spec's OwnerProof has no `provider` (the identity provider's own proof, api/oidc/routes.ts
// providerProof) and types the credential; the body goes out exactly as ProveOwner made it.
const proof = (p: OwnerProofBody) => p as OwnerProof

export const readPasskeys = (scope: AccountScope): Promise<PasskeyList> =>
  forAccount(scope, (signal) => api.listPasskeys({ signal }))
export const readPassword = (scope: AccountScope): Promise<GetAccountPassword200> =>
  forAccount(scope, (signal) => api.getAccountPassword({ signal }))

export const savePassword = (scope: AccountScope, next: string, p: OwnerProofBody) =>
  forAccount(scope, (signal) => api.setAccountPassword({ next, ...proof(p) }, { signal }))
export const removePassword = (scope: AccountScope, p: OwnerProofBody) =>
  forAccount(scope, (signal) => api.removeAccountPassword(proof(p), { signal }))
export const saveEmail = (scope: AccountScope, email: string, p: OwnerProofBody) =>
  forAccount(scope, (signal) => api.setAccountEmail({ email, ...proof(p) }, { signal }))
export const removeEmail = (scope: AccountScope, p: OwnerProofBody) =>
  forAccount(scope, (signal) => api.removeAccountEmail(proof(p), { signal }))

export const renamePasskey = (scope: AccountScope, id: string, name: string): Promise<PasskeyList> =>
  forAccount(scope, (signal) => api.renamePasskey({ id, name }, { signal }))
export const removePasskey = (scope: AccountScope, id: string, p: OwnerProofBody): Promise<PasskeyList> =>
  forAccount(scope, (signal) => api.removePasskey(proof(p), { id }, { signal }))
export const addPasskeyOptions = (scope: AccountScope, p: OwnerProofBody) =>
  forAccount(scope, (signal) => api.addPasskeyOptions(proof(p), { signal }))
export const addPasskeyVerify = (scope: AccountScope, cid: string | undefined, credential: unknown, name: string) =>
  forAccount(scope, (signal) =>
    api.addPasskeyVerify({ cid, credential, name } as Parameters<typeof api.addPasskeyVerify>[0], { signal }),
  ) as Promise<PasskeyList>

/** A one-time code for another device of this account. Shown once by its sheet, never kept. */
export const createDeviceLink = (scope: AccountScope, p: OwnerProofBody): Promise<CreateDeviceLink200> =>
  forAccount(scope, (signal) => api.createDeviceLink(proof(p), { signal }))

// Redeeming a code on the device being added: the browser may be a guest or signed in as anyone.
// Checking a code is read for the account signed in at the time (its answer says whether the code is
// for another profile). The verify is not: its answer has already signed this browser in to the
// code's profile (the cookie is set), so the caller always carries it through to that account.
export const deviceLinkOptions = (scope: AccountScope, code: string): Promise<DeviceLinkOptions200> =>
  forAccount(scope, (signal) => api.deviceLinkOptions({ code }, { signal }))
export const deviceLinkVerify = (body: Omit<DeviceLinkVerifyBody, 'credential'> & { credential: unknown }) =>
  api.deviceLinkVerify(body as DeviceLinkVerifyBody)

/** Whether this server asks for an invite code (GET /api/config), for the registration form. */
export const readInviteOnly = (scope: AccountScope) =>
  forAccount(scope, (signal) => api.getConfig({ signal })).then((c) => !!c.invite_only)
