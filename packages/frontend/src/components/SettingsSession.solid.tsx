/** @jsxImportSource @solidjs/web */
import { Show, createSignal, onSettled, type Element } from 'solid-js'
import { sessionSignal } from '../data/session.solid.ts'

// Discard forms and account-specific results when the session that opened the sheet ends.
export function SettingsSession(props: { children: Element }) {
  const signal = sessionSignal()
  const [active, setActive] = createSignal(!signal.aborted)
  onSettled(() => {
    const end = () => setActive(false)
    if (signal.aborted) end()
    else signal.addEventListener('abort', end, { once: true })
    return () => signal.removeEventListener('abort', end)
  })
  return <Show when={active()}>{props.children}</Show>
}
