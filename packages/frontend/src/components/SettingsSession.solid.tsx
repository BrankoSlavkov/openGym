/** @jsxImportSource @solidjs/web */
import { Show, createSignal, onSettled, type Element } from 'solid-js'
import { sessionSignal } from '../data/session.solid.ts'

// A Settings sheet belongs to the account that opened it: when the session ends (another account,
// or this one signed out), its form and results are dropped and the sheet closes, as the Coach's do
// (coach/coach-sheet.solid.tsx).
export function SettingsSession(props: { close?: () => void; children: Element }) {
  const signal = sessionSignal()
  const [active, setActive] = createSignal(!signal.aborted)
  onSettled(() => {
    const end = () => {
      setActive(false)
      props.close?.()
    }
    if (signal.aborted) end()
    else signal.addEventListener('abort', end, { once: true })
    return () => signal.removeEventListener('abort', end)
  })
  return <Show when={active()}>{props.children}</Show>
}
