/** @jsxImportSource @solidjs/web */
// History, in Solid (migration-plan.md, C2; was History.tsx): every workout newest first, with the
// noted days off, recovery sessions and activities between them (history-rows.ts).
//
// The list grows as it is scrolled: the first PAGE rows, then PAGE more whenever its end comes within
// a screen or so. A 400-workout history rendered every row (some 1500 components) on each open. How
// far it had grown is kept for the session, so coming back (the back button, the edge swipe) renders
// the same rows and the page lands where it was scrolled to.
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nav } from '../lib/nav.ts'
import Icon from '../components/Icon.solid.tsx'
import Button from '../components/Button.solid.tsx'
import EmptyState from '../components/EmptyState.solid.tsx'
import { logPastWorkoutSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { recoverySheet, reportSheet } from '../shell/react-parts.ts'
import { historyRowKey, historyRows } from './history-rows.ts'
import HistoryRowView from './history/HistoryRowView.solid.tsx'

export const HISTORY_PAGE = 60
let grownTo = HISTORY_PAGE

export default function History() {
  const st = useStore.select((s) => s.S)
  const rows = createMemo(() => historyRows(st()))
  const workouts = createMemo(() => st().workouts.length)
  const [shown, setShown] = createSignal(Math.max(HISTORY_PAGE, grownTo))
  const more = createMemo(() => rows().length > shown())
  const visible = createMemo(() => (more() ? rows().slice(0, shown()) : rows()))
  let end: HTMLDivElement | undefined
  createEffect(shown, (n) => {
    grownTo = Math.max(grownTo, n)
  })
  // Watch the end of the list while there is more; a new page watches again from its new end.
  const watching = createMemo(() => (more() ? shown() : -1))
  createEffect(watching, (n) => {
    if (n < 0) return
    const IO = typeof window !== 'undefined' ? window.IntersectionObserver : undefined
    // Without an observer (an old engine) the list is simply whole, as before.
    if (typeof IO !== 'function') {
      setShown(Infinity)
      return
    }
    const io = new IO(
      (es) => {
        if (es.some((e) => e.isIntersecting)) setShown((v) => v + HISTORY_PAGE)
      },
      { rootMargin: '0px 0px 1200px 0px' },
    )
    if (end) io.observe(end)
    return () => io.disconnect()
  })
  return (
    <>
      <div class="hdr">
        <button
          class="iconbtn"
          data-back="/stats"
          data-tour="history-back"
          onClick={() => nav('/stats')}
          aria-label="Stats"
        >
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>History</h1>
          <div class="sub">{workouts() === 1 ? `${workouts()} workout` : `${workouts()} workouts`}</div>
        </div>
        {/* A sauna, an ice bath (components/RecoverySheet.tsx): logged from here, listed below with the workouts. */}
        <Show when={rows().length > 0}>
          <button
            class="iconbtn"
            onClick={() => recoverySheet()}
            aria-label="Log recovery"
            title="Log recovery"
            style={{ 'margin-inline-end': '8px' }}
          >
            <Icon name="sparkles" />
          </button>
        </Show>
        <Show when={workouts() > 0}>
          <button
            class="iconbtn"
            onClick={() => reportSheet()}
            aria-label="Performance report"
            title="Performance report"
          >
            <Icon name="note" />
          </button>
        </Show>
      </div>
      <Show
        when={rows().length > 0}
        fallback={
          <EmptyState icon="history" text="No workouts yet. Your first one will land here.">
            <Button variant="tinted" icon="plus" data-tour="history-add" onClick={() => logPastWorkoutSheet()}>
              Log a past workout
            </Button>
            <div style={{ height: '8px' }} />
            <Button variant="ghost" icon="sparkles" onClick={() => recoverySheet()}>
              Log recovery
            </Button>
          </EmptyState>
        }
      >
        <Button
          icon="plus"
          data-tour="history-add"
          onClick={() => logPastWorkoutSheet()}
          style={{ 'margin-bottom': '12px' }}
        >
          Log a past workout
        </Button>
        <div class="list">
          <For each={visible()} keyed={historyRowKey}>
            {(r, i) => <HistoryRowView row={r()} first={i() === 0} />}
          </For>
        </div>
        <Show when={more()}>
          <div ref={(n) => (end = n)} aria-hidden="true" style={{ height: '1px' }} />
        </Show>
      </Show>
    </>
  )
}
