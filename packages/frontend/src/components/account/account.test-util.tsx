/** @jsxImportSource @solidjs/web */
// Shared by Settings → Account's Solid tests (migration-plan.md, D1): the real store and sheet stack,
// hosts that are unmounted together, and the stand-in network of account-net.test-util.ts.
import { net } from './account-net.test-util.ts'
import { DEF, useStore, type StoreUser, type SyncInfo } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, interactAsync, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet } from '../sheets/top-sheet.test-util.ts'

export { net, apiMock, fail, named, type ApiCall, type Proof } from './account-net.test-util.ts'

/** A browser with no server session: a guest's, or before the first sync. */
export const LOCAL_SYNC: SyncInfo = {
  status: 'local',
  offline: false,
  pending: false,
  auth: false,
  lastError: null,
  lastSynced: 0,
  server: null,
  held: false,
}

const mounted: TestRoot[] = []
const hosts: HTMLElement[] = []

/** Resets the network, the store's account and the sheets; signs `user` in (null: a guest). */
export function resetAccount(user: StoreUser | null = { id: 'u1', name: 'Ana' }, config: object = {}) {
  net.webauthn = true
  net.calls.length = 0
  net.answers = {}
  net.toast.mockReset()
  net.passkeyAssertion.mockReset().mockImplementation(async () => ({ cid: 'c1', credential: { id: 'k1' } }))
  net.createPasskey.mockReset().mockImplementation(async () => ({ id: 'new-cred' }))
  net.passkeyLogin.mockReset()
  net.passkeyRegister.mockReset()
  useUI.setState({ sheets: [], toast: (m: string) => net.toast(m) })
  useStore.setState({ S: structuredClone(DEF), user, config, sync: LOCAL_SYNC })
}

/** Draws into a host of its own. */
export function mount(el: Renderable): HTMLDivElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  hosts.push(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}

/** Draws the sheet on top of useUI's stack. */
export function topSheet(): HTMLDivElement {
  const host = mountTopSheet(mounted)
  hosts.push(host)
  return host
}

export function unmountAll() {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
    hosts.splice(0).forEach((h) => h.remove())
  })
}
/** Unmounts the last host drawn (a sheet going away). */
export function unmountLast() {
  interact(() => {
    mounted.pop()?.unmount()
    hosts.pop()?.remove()
  })
}

/** Lets promises and the timers they wait on settle, a few rounds. */
export async function settle(rounds = 4) {
  for (let i = 0; i < rounds; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}

export function type(el: Element | null | undefined, value: string) {
  interact(() => {
    const input = el as HTMLInputElement | null
    if (!input) throw new Error('no field')
    // oxlint-disable-next-line typescript/unbound-method -- called with its receiver right here.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
export const byPlaceholder = (host: ParentNode, p: string) =>
  host.querySelector<HTMLInputElement>(`input[placeholder="${p}"]`)
export const button = (host: ParentNode, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
export const alertText = (host: ParentNode) => host.querySelector<HTMLElement>('[role="alert"]')?.textContent || null
export const titles = (host: ParentNode) => [...host.querySelectorAll<HTMLElement>('.lrow-t')].map((e) => e.textContent)
export const rowTitled = (host: ParentNode, title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)

export async function click(host: ParentNode, text: string) {
  const b = button(host, text)
  if (!b) throw new Error(`no button "${text}"`)
  interact(() => b.click())
  await settle()
}
export async function submit(host: ParentNode) {
  const form = host.querySelector('form')
  if (!form) throw new Error('no form')
  interact(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await settle()
}
export async function tapRow(host: ParentNode, title: string) {
  const row = rowTitled(host, title)
  if (!row) throw new Error(`no row "${title}"`)
  interact(() => row.click())
  await settle()
}
export const calls = (method: string, path?: string) =>
  net.calls.filter((c) => c.method === method && (path == null || c.path === path))
