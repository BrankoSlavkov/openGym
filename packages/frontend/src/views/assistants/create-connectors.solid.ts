// The connector tokens behind "Use your subscription" (migration-plan.md, C6; was the state in
// Assistants.tsx): the list, a look again every few seconds while the picked assistant has not
// called yet, "Test the connection" and disconnecting. Reads and writes go through src/data/
// (listTokens, revokeToken). The list is read on purpose (a load, the poll, the test button), not
// through an async memo: the screen shows the cards straight away and fills in "Connected" when the
// answer lands, as before, instead of waiting behind the route's Loading.
import { createEffect, createMemo, createSignal, onCleanup, runWithOwner, type Accessor } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type { ApiToken } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { listTokens, revokeToken } from '../../data/index.solid.ts'
import { assistantById, connectionOf, type ConnectorToken } from '../../lib/assistants.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'

const POLL_MS = 5000

// A fresh copy of the list, read outside any owner: the query neither tracks nor needs the router.
const freshTokens = () =>
  runWithOwner(null, () => {
    revalidate(listTokens.key)
    return listTokens()
  })

export function createConnectors(src: { mcp: Accessor<boolean>; pick: Accessor<string | null> }) {
  const toast = (msg: string) => useUI.getState().toast(msg)
  const [tokens, setTokens] = createSignal<ApiToken[] | null>(null)
  const [checking, setChecking] = createSignal(false)
  let gone = false
  onCleanup(() => (gone = true))

  const load = () =>
    freshTokens()
      .then((d) => {
        const list = d.tokens || []
        if (!gone) setTokens(list)
        return list
      })
      .catch(() => null)
  createEffect(src.mcp, (on) => {
    if (on) void load()
  })

  const picked = createMemo(() => assistantById(src.pick()))
  const conn = createMemo(() => {
    const a = picked()
    const list = tokens()
    return a && list ? connectionOf(list, a.id) : null
  })
  // While a card is open and that assistant has not called yet, look again every few seconds: the
  // consent screen opens in another tab or app, and coming back should already say "Connected".
  const waiting = createMemo(() => !!(src.mcp() && picked() && !conn()?.used))
  createEffect(waiting, (on) => {
    if (!on) return
    const look = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const id = setInterval(look, POLL_MS)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', look)
    }
  })

  const check = async () => {
    setChecking(true)
    const list = await load()
    if (!gone) setChecking(false)
    const a = picked()
    const c = list && a ? connectionOf(list, a.id) : null
    if (!c || !a) toast('Not connected yet. Finish the steps above, then try again.')
    else if (!c.used) toast(`Signed in, but ${a.name} hasn’t called yet. Ask it something about your training.`)
  }

  const revoke = (tok: ConnectorToken) =>
    confirmSheet({
      title: `Disconnect ${assistantById(tok.connector.assistant)?.name || tok.connector.client || 'this assistant'}?`,
      message: 'It loses access right away. You can connect it again any time.',
      confirmText: 'Disconnect',
      danger: true,
      onConfirm: () =>
        void revokeToken(tok.id)
          .then((d) => {
            if (!gone) setTokens(d.tokens || [])
            toast('Disconnected')
          })
          .catch((e: { message?: string } | null) => toast(e?.message || 'Something went wrong')),
    })

  return { tokens, picked, conn, checking, check, revoke }
}
