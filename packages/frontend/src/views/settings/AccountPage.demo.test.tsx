/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Account in the public demo (migration-plan.md, D1): no picture, no server, no account
// rows; the demo's own: what it is, "Reset demo data" (asked first), and the way to self-host.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { setNav } from '../../lib/nav.ts'
import {
  click,
  mount,
  net,
  resetAccount,
  settle,
  tapRow,
  titles,
  topSheet,
  unmountAll,
} from '../../components/account/account.test-util.tsx'
import AccountPage from './AccountPage.solid.tsx'

vi.mock('../../lib/api.ts', async (orig) =>
  (await import('../../components/account/account-net.test-util.ts')).apiMock(await orig()),
)
vi.mock('../../lib/demo.ts', async (orig) => ({ ...(await orig<object>()), DEMO: true }))

const resetDemo = vi.fn(async () => {})
const navs: string[] = []
beforeEach(() => {
  resetAccount(null)
  navs.length = 0
  setNav((to) => void navs.push(String(to)))
  resetDemo.mockClear()
  useStore.setState({ resetDemo } as never)
})
afterEach(() => unmountAll())

describe('Settings → Account in the demo', () => {
  it('shows the demo rows only, and asks nothing of a server', async () => {
    const host = mount(() => <AccountPage />)
    await settle()
    expect(titles(host)).toEqual(['You’re in the demo', 'Reset demo data', 'Self-host RepLedger'])
    expect(host.querySelector('.sect-t')?.textContent).toBe('Demo')
    expect(host.querySelector('[data-avatar]')).toBeNull()
    expect(net.calls).toEqual([])
  })

  it('"Reset demo data" asks first, then resets, goes home and says so', async () => {
    const host = mount(() => <AccountPage />)
    await settle()
    await tapRow(host, 'Reset demo data')
    const sheet = topSheet()
    expect(sheet.querySelector('h3')?.textContent).toBe('Reset demo data?')
    expect(resetDemo).not.toHaveBeenCalled()
    await click(sheet, 'Reset')
    expect(resetDemo).toHaveBeenCalledTimes(1)
    expect(navs).toEqual(['/home'])
    expect(net.toast).toHaveBeenCalledWith('Demo data reset')
  })
})
