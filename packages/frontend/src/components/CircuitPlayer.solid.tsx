/** @jsxImportSource @solidjs/web */
// The circuit player (lib/circuit.ts, store/useCircuit.ts): the whole screen for one clock
// (migration-plan.md, A4; was CircuitPlayer.tsx). Ready before the clock starts, the running clock,
// the reps question at an AMRAP's end and the result; parts under circuit-player/. Opened from the
// circuit's card in the workout; it can be closed and opened again while the clock keeps running.
import { createEffect, Match, Show, Switch } from 'solid-js'
// stylex.attrs directly: sx()'s StyleXStyles type rejects this style's numeric z-index.
import * as stylex from '@stylexjs/stylex'
import { styles } from './CircuitPlayer.styles.ts'
import { useStore } from '../store/useStore.ts'
import { useCircuit } from '../store/useCircuit.ts'
import { createWakeLock } from '../primitives/create-wake-lock.ts'
import Ask from './circuit-player/Ask.solid.tsx'
import Ready from './circuit-player/Ready.solid.tsx'
import Result from './circuit-player/Result.solid.tsx'
import Running from './circuit-player/Running.solid.tsx'

export default function CircuitPlayer() {
  const open = useCircuit.select((s) => s.open)
  const run = useCircuit.select((s) => s.run)
  const ask = useCircuit.select((s) => s.ask)
  const result = useCircuit.select((s) => s.result)
  const S = useStore.select((s) => s.S)
  const close = () => useCircuit.getState().close()
  let box: HTMLDivElement | undefined
  const running = () => {
    const r = run()
    return !!r && !r.ended && r.paused == null
  }
  // The screen stays on while the clock runs in front of you.
  createWakeLock(() => open() && running())
  createEffect(open, (isOpen) => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    box?.focus?.()
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <Show when={open() && (!!S()?.active || !!result())}>
      <div
        ref={(el) => (box = el)}
        class={'cp-screen ' + (stylex.attrs(styles.cpScreen).class ?? '')}
        role="dialog"
        aria-modal="true"
        aria-label="Circuit timer"
        tabindex={-1}
      >
        <Switch fallback={<Ready S={S()} close={close} />}>
          <Match when={ask() && run()}>{(r) => <Ask run={r()} m={ask()?.m ?? 0} />}</Match>
          <Match when={result() && run()}>
            {(r) => <Show when={result()}>{(res) => <Result S={S()} run={r()} result={res()} close={close} />}</Show>}
          </Match>
          <Match when={run() && !run()?.ended && run()}>{(r) => <Running S={S()} run={r()} close={close} />}</Match>
        </Switch>
      </div>
    </Show>
  )
}
