// @vitest-environment happy-dom
// Settings → Account's requests belong to the account they were made for (migration-plan.md, D1):
// nothing is sent for an account that is no longer signed in here, and an answer that arrives after
// another one signed in is never handed on. The send is a stand-in; no network.
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { accountScope, forAccount } from './account-auth.solid.ts'

beforeEach(() => useStore.setState({ user: { id: 'u1', name: 'Ana' } }))

describe('forAccount', () => {
  it('sends with the scope, and hands the answer on while the account is the same', async () => {
    const scope = accountScope()
    const send = vi.fn(async (signal: AbortSignal) => (signal === scope ? 'answer' : 'wrong signal'))
    await expect(forAccount(scope, send)).resolves.toBe('answer')
  })

  it('sends nothing once another account is signed in', async () => {
    const scope = accountScope()
    useStore.setState({ user: { id: 'u2', name: 'Bea' } })
    const send = vi.fn(async () => 'answer')
    await expect(forAccount(scope, send)).rejects.toMatchObject({ name: 'AbortError' })
    expect(send).not.toHaveBeenCalled()
  })

  it('a late answer for the account before is dropped, even when the send ignores the signal', async () => {
    const scope = accountScope()
    let answer = (_v: string) => {}
    const pending = forAccount(scope, () => new Promise<string>((r) => (answer = r)))
    useStore.setState({ user: { id: 'u2', name: 'Bea' } })
    answer('u1 secrets')
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('signing out and back in as the same account still drops what was asked before', async () => {
    const scope = accountScope()
    useStore.setState({ user: null })
    useStore.setState({ user: { id: 'u1', name: 'Ana' } })
    const send = vi.fn(async () => 'answer')
    await expect(forAccount(scope, send)).rejects.toMatchObject({ name: 'AbortError' })
    expect(send).not.toHaveBeenCalled()
  })
})
