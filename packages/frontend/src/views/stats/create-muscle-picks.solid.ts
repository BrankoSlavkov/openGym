/** @jsxImportSource @solidjs/web */
// What was picked on the Muscles card, kept across its three views (migration-plan.md, D5b).
import { createSignal, untrack } from 'solid-js'

export function createMusclePicks(planFocus: () => boolean) {
  const [mode, setMode] = createSignal(untrack(planFocus) ? 'planned' : 'done')
  const [win, setWin] = createSignal(7)
  const [weekOffset, setWeekOffset] = createSignal(0)
  const [hard, setHard] = createSignal(false)
  const [sel, setSel] = createSignal<string | null>(null)
  const [more, setMore] = createSignal(false)
  const [missOpen, setMissOpen] = createSignal(false)
  return {
    mode,
    setMode,
    win,
    setWin,
    weekOffset,
    setWeekOffset,
    hard,
    setHard,
    sel,
    setSel,
    more,
    setMore,
    missOpen,
    setMissOpen,
    toggleSel: (m: string) => {
      setSel((s) => (s === m ? null : m))
    },
    reset: () => {
      setSel(null)
      setMore(false)
    },
  }
}

export type MusclePicks = ReturnType<typeof createMusclePicks>
